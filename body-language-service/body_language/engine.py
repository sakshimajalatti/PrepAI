"""Core reusable BodyLanguageEngine orchestrating analyzers, calibration, and temporal tracking."""

from __future__ import annotations

import time
import uuid
from typing import Dict, List, Optional

import numpy as np

from .analyzers import (
    EngagementAnalyzer,
    HandBehaviorAnalyzer,
    HeadPoseAnalyzer,
    PostureAnalyzer,
)
from .analyzers.geometry import (
    POSE_LEFT_ELBOW,
    POSE_LEFT_HIP,
    POSE_LEFT_SHOULDER,
    POSE_LEFT_WRIST,
    POSE_RIGHT_ELBOW,
    POSE_RIGHT_HIP,
    POSE_RIGHT_SHOULDER,
    POSE_RIGHT_WRIST,
    get_landmark,
)
from .config import AnalysisConfig
from .landmarkers import MediaPipeLandmarkerBundle
from .smoothing import TemporalBehaviorTracker
from .types import (
    CalibrationBaseline,
    FrameAnalysis,
    FrameLandmarks,
    FramingStatus,
    MetricResult,
    MetricStatus,
    SessionSummary,
)

# Maps metric keys to temporal behavior tracker keys
_ALERT_LABELS = {
    "head_tilt": "Head tilt detected",
    "head_off_center": "Please center yourself in the frame",
    "shoulder_misalignment": "Shoulders appear uneven",
    "slouching": "Slouching detected — sit upright",
    "leaning_forward": "Leaning forward toward camera",
    "leaning_backward": "Leaning far back",
    "excessive_hand_movement": "Excessive arm/hand movement",
    "hand_near_face": "Hand near face",
    "face_touching": "Face touching detected",
    "hair_touching": "Hair touching detected",
    "low_camera_engagement": "Low camera engagement — look toward camera",
    "multiple_people": "Multiple people detected in camera frame",
}


class BodyLanguageEngine:
    """Reusable upper-body language analysis engine for PrepAI interview workflows.

    Can be driven either by OpenCV BGR frames via `process_frame()` or directly by
    normalized `FrameLandmarks` via `process_landmarks()` (ideal for unit testing
    or client-side landmark streaming in Phase 2).
    """

    def __init__(
        self,
        config: Optional[AnalysisConfig] = None,
        workflow_context: str = "standalone",
        session_id: Optional[str] = None,
        auto_load_mediapipe: bool = True,
    ):
        self.config = config or AnalysisConfig()
        self.workflow_context = workflow_context
        self.session_id = session_id or str(uuid.uuid4())

        self.head_analyzer = HeadPoseAnalyzer(self.config)
        self.posture_analyzer = PostureAnalyzer(self.config)
        self.hand_analyzer = HandBehaviorAnalyzer(self.config)
        self.engagement_analyzer = EngagementAnalyzer(self.config)
        self.tracker = TemporalBehaviorTracker(self.config.behaviors)

        self.landmarkers: Optional[MediaPipeLandmarkerBundle] = (
            MediaPipeLandmarkerBundle(self.config) if auto_load_mediapipe else None
        )

        self.baseline = CalibrationBaseline()
        self._calib_samples: List[Dict[str, float]] = []
        self._manual_recalibrate_requested = False

        self._frame_index = 0
        self._start_ts: Optional[float] = None
        self._last_ts: float = 0.0
        self._engagement_sum = 0.0
        self._engagement_count = 0

    def request_calibration(self) -> None:
        """Reset calibration baseline and collect fresh neutral posture frames."""
        self.baseline = CalibrationBaseline()
        self._calib_samples.clear()
        self._manual_recalibrate_requested = True

    def process_frame(
        self,
        bgr_frame: np.ndarray,
        timestamp_sec: Optional[float] = None,
    ) -> tuple[FrameAnalysis, FrameLandmarks]:
        """Run MediaPipe detection on a BGR frame and return (FrameAnalysis, FrameLandmarks)."""
        if self.landmarkers is None:
            raise RuntimeError(
                "MediaPipe landmarkers are not loaded. Set auto_load_mediapipe=True or use process_landmarks()."
            )
        ts = timestamp_sec if timestamp_sec is not None else time.monotonic()
        landmarks = self.landmarkers.detect(bgr_frame, timestamp_sec=ts)
        analysis = self.process_landmarks(landmarks)
        return analysis, landmarks

    def process_landmarks(self, landmarks: FrameLandmarks) -> FrameAnalysis:
        """Analyze a single FrameLandmarks payload without requiring live camera access."""
        ts = landmarks.timestamp_sec
        if self._start_ts is None:
            self._start_ts = ts
        self._last_ts = max(self._last_ts, ts)
        self._frame_index += 1

        framing = self._assess_framing(landmarks)

        # Collect calibration samples when neutral upper-body framing is visible
        if not self.baseline.calibrated and framing.shoulders_visible and framing.face_visible:
            self._collect_calibration_sample(landmarks)

        # Run modular analyzers
        head_metrics = self.head_analyzer.analyze(landmarks, self.baseline)
        posture_metrics = self.posture_analyzer.analyze(landmarks, self.baseline)
        hand_metrics = self.hand_analyzer.analyze(landmarks)
        engagement_metrics = self.engagement_analyzer.analyze(
            landmarks, self.head_analyzer.last_angles_deg, self.baseline
        )
        people_count = landmarks.people_count or (1 if (landmarks.pose or landmarks.face) else 0)
        multiple_people_metric = MetricResult(
            status=MetricStatus.DETECTED,
            detected=(people_count >= 2),
            value=float(people_count),
            label="multiple_people" if people_count >= 2 else "single_person",
            details={"people_count": people_count},
        )

        metrics = {
            **head_metrics,
            **posture_metrics,
            **hand_metrics,
            **engagement_metrics,
            "multiple_people": multiple_people_metric,
        }

        # Update temporal hysteresis tracker for every behavior
        behaviors = {}

        def track(behavior_key: str, metric_key: str, trigger_override: Optional[bool] = None):
            m = metrics.get(metric_key)
            if m is None:
                return
            available = m.status == MetricStatus.DETECTED
            raw = trigger_override if trigger_override is not None else m.detected
            behaviors[behavior_key] = self.tracker.update(
                behavior_key, ts, available=available, raw_detected=(available and raw)
            )

        track("head_tilt", "head_tilt")
        track("head_off_center", "head_positioning")
        track("shoulder_misalignment", "shoulder_alignment")
        track("slouching", "slouching")
        track(
            "leaning_forward",
            "leaning",
            trigger_override=(metrics["leaning"].label == "leaning_forward"),
        )
        track(
            "leaning_backward",
            "leaning",
            trigger_override=(metrics["leaning"].label == "leaning_backward"),
        )
        track("excessive_hand_movement", "arm_hand_movement")
        track("hand_near_face", "hand_near_face")
        track("face_touching", "face_touching")
        track("hair_touching", "hair_touching")
        track("low_camera_engagement", "camera_engagement")
        track("multiple_people", "multiple_people")

        # Track engagement average over valid frames only
        eng = metrics.get("camera_engagement")
        eng_score = None
        if eng and eng.status == MetricStatus.DETECTED and eng.value is not None:
            eng_score = float(eng.value)
            self._engagement_sum += eng_score
            self._engagement_count += 1

        # Repetitive face/hair touching flag (based on rolling window episode count)
        face_touch_stats = behaviors.get("face_touching")
        hair_touch_stats = behaviors.get("hair_touching")
        repetitive_touch = bool(
            (face_touch_stats and face_touch_stats.events_in_window >= self.config.repetitive_touch_min_events)
            or (hair_touch_stats and hair_touch_stats.events_in_window >= self.config.repetitive_touch_min_events)
        )

        # Build human-readable active alert messages
        active_alerts = [
            _ALERT_LABELS.get(name, name)
            for name, stat in behaviors.items()
            if stat.active
        ]
        if repetitive_touch:
            active_alerts.append("Repetitive face/hair touching detected")

        calib_progress = (
            1.0
            if self.baseline.calibrated
            else min(1.0, len(self._calib_samples) / max(self.config.auto_calibrate_frames, 1))
        )

        return FrameAnalysis(
            timestamp_sec=ts,
            frame_index=self._frame_index,
            workflow_context=self.workflow_context,
            framing=framing,
            calibrated=self.baseline.calibrated,
            calibration_progress=calib_progress,
            metrics=metrics,
            behaviors=behaviors,
            active_alerts=active_alerts,
            camera_engagement_score=eng_score,
            repetitive_face_or_hair_touch=repetitive_touch,
            raw_landmarks_summary={
                "pose_detected": bool(landmarks.pose),
                "face_detected": bool(landmarks.face),
                "hands_detected": len(landmarks.hands),
            },
        )

    def _collect_calibration_sample(self, landmarks: FrameLandmarks) -> None:
        sample = self.posture_analyzer.extract_calibration_sample(landmarks)
        if not sample:
            return

        # Include current head pose angles if available
        if self.head_analyzer.last_angles_deg is not None:
            p, y, r = self.head_analyzer.last_angles_deg
            sample["head_pitch_deg"] = p
            sample["head_yaw_deg"] = y
            sample["head_roll_deg"] = r

        self._calib_samples.append(sample)
        if len(self._calib_samples) >= self.config.auto_calibrate_frames:
            self._finalize_calibration()

    def _finalize_calibration(self) -> None:
        samples = self._calib_samples
        if not samples:
            return

        def avg(key: str, default: Optional[float] = None) -> Optional[float]:
            vals = [s[key] for s in samples if key in s]
            return (sum(vals) / len(vals)) if vals else default

        self.baseline = CalibrationBaseline(
            calibrated=True,
            samples_collected=len(samples),
            shoulder_width=avg("shoulder_width"),
            shoulder_mid_y=avg("shoulder_mid_y"),
            shoulder_mid_z=avg("shoulder_mid_z"),
            ear_to_shoulder_ratio=avg("ear_to_shoulder_ratio"),
            nose_to_shoulder_ratio=avg("nose_to_shoulder_ratio"),
            head_pitch_deg=avg("head_pitch_deg", 0.0) or 0.0,
            head_yaw_deg=avg("head_yaw_deg", 0.0) or 0.0,
            head_roll_deg=avg("head_roll_deg", 0.0) or 0.0,
        )
        self._manual_recalibrate_requested = False

    def _assess_framing(self, landmarks: FrameLandmarks) -> FramingStatus:
        face_visible = bool(landmarks.face)
        hands_count = len(landmarks.hands)

        if not landmarks.pose and not face_visible:
            return FramingStatus(
                status="no_person",
                guidance="No upper body detected. Step into view facing the camera.",
            )

        shoulders_visible = False
        elbows_visible = False
        wrists_visible = False
        waist_visible = False

        if landmarks.pose:
            min_v = self.config.min_landmark_visibility
            min_p = self.config.min_landmark_presence
            margin = self.config.frame_edge_margin

            l_sh = get_landmark(landmarks.pose, POSE_LEFT_SHOULDER, min_v, min_p, margin)
            r_sh = get_landmark(landmarks.pose, POSE_RIGHT_SHOULDER, min_v, min_p, margin)
            shoulders_visible = bool(l_sh and r_sh)

            l_el = get_landmark(landmarks.pose, POSE_LEFT_ELBOW, min_v, min_p, margin)
            r_el = get_landmark(landmarks.pose, POSE_RIGHT_ELBOW, min_v, min_p, margin)
            elbows_visible = bool(l_el or r_el)

            l_wr = get_landmark(landmarks.pose, POSE_LEFT_WRIST, min_v, min_p, margin)
            r_wr = get_landmark(landmarks.pose, POSE_RIGHT_WRIST, min_v, min_p, margin)
            wrists_visible = bool(l_wr or r_wr)

            l_hip = get_landmark(landmarks.pose, POSE_LEFT_HIP, min_v, min_p, margin)
            r_hip = get_landmark(landmarks.pose, POSE_RIGHT_HIP, min_v, min_p, margin)
            waist_visible = bool(l_hip or r_hip)

            if l_sh and r_sh:
                sh_span = abs(r_sh.x - l_sh.x)
                if sh_span > 0.72:
                    return FramingStatus(
                        status="too_close",
                        face_visible=face_visible,
                        shoulders_visible=shoulders_visible,
                        elbows_visible=elbows_visible,
                        wrists_visible=wrists_visible,
                        waist_visible=waist_visible,
                        hands_visible_count=hands_count,
                        guidance="Move back slightly so head to waist fits comfortably.",
                    )
                if sh_span < 0.14:
                    return FramingStatus(
                        status="too_far",
                        face_visible=face_visible,
                        shoulders_visible=shoulders_visible,
                        elbows_visible=elbows_visible,
                        wrists_visible=wrists_visible,
                        waist_visible=waist_visible,
                        hands_visible_count=hands_count,
                        guidance="Move closer so your upper body fills the frame clearly.",
                    )

        if face_visible and shoulders_visible and waist_visible:
            return FramingStatus(
                status="optimal",
                face_visible=face_visible,
                shoulders_visible=shoulders_visible,
                elbows_visible=elbows_visible,
                wrists_visible=wrists_visible,
                waist_visible=waist_visible,
                hands_visible_count=hands_count,
                guidance="Great head-to-waist framing.",
            )

        if face_visible and shoulders_visible:
            return FramingStatus(
                status="partial",
                face_visible=face_visible,
                shoulders_visible=shoulders_visible,
                elbows_visible=elbows_visible,
                wrists_visible=wrists_visible,
                waist_visible=waist_visible,
                hands_visible_count=hands_count,
                guidance="Upper body visible (waist optional/out of frame).",
            )

        return FramingStatus(
            status="partial",
            face_visible=face_visible,
            shoulders_visible=shoulders_visible,
            elbows_visible=elbows_visible,
            wrists_visible=wrists_visible,
            waist_visible=waist_visible,
            hands_visible_count=hands_count,
            guidance="Adjust camera to show head and shoulders clearly.",
        )

    def get_summary(self) -> SessionSummary:
        duration = max(0.0, self._last_ts - self._start_ts) if self._start_ts is not None else 0.0
        stats = self.tracker.get_all_stats(self._last_ts)
        avg_eng = (
            self._engagement_sum / self._engagement_count
            if self._engagement_count > 0
            else None
        )

        face_touch = stats.get("face_touching")
        hair_touch = stats.get("hair_touching")
        rep_face = bool(
            face_touch and face_touch.event_count >= self.config.repetitive_touch_min_events
        )
        rep_hair = bool(
            hair_touch and hair_touch.event_count >= self.config.repetitive_touch_min_events
        )

        notes: List[str] = []
        if not self.baseline.calibrated:
            notes.append("Session ended before neutral posture calibration completed.")
        if rep_face:
            notes.append(f"Repetitive face touching detected ({face_touch.event_count} times).")
        if rep_hair:
            notes.append(f"Repetitive hair touching detected ({hair_touch.event_count} times).")
        slouch = stats.get("slouching")
        if slouch and slouch.percentage_of_observed >= 20.0:
            notes.append(
                f"Slouching observed for {slouch.percentage_of_observed:.1f}% of tracked time."
            )
        if avg_eng is not None and avg_eng < 65.0:
            notes.append(f"Average camera engagement was moderate/low ({avg_eng:.1f}/100).")

        return SessionSummary(
            session_id=self.session_id,
            workflow_context=self.workflow_context,
            duration_sec=duration,
            frames_processed=self._frame_index,
            calibrated=self.baseline.calibrated,
            baseline=self.baseline,
            avg_camera_engagement_score=avg_eng,
            behaviors=stats,
            repetitive_face_touch_detected=rep_face,
            repetitive_hair_touch_detected=rep_hair,
            notes=notes,
        )

    def reset(self) -> None:
        self.head_analyzer.reset()
        self.posture_analyzer.reset()
        self.hand_analyzer.reset()
        self.engagement_analyzer.reset()
        self.tracker.reset()
        self.baseline = CalibrationBaseline()
        self._calib_samples.clear()
        self._frame_index = 0
        self._start_ts = None
        self._last_ts = 0.0
        self._engagement_sum = 0.0
        self._engagement_count = 0

    def close(self) -> None:
        if self.landmarkers is not None:
            self.landmarkers.close()
