"""Upper-body posture analyzer: shoulder alignment, slouching, and forward/backward lean."""

from __future__ import annotations

from typing import Dict, Optional

from ..config import AnalysisConfig
from ..smoothing import EMASmoother
from ..types import CalibrationBaseline, FrameLandmarks, MetricResult, MetricStatus
from .geometry import (
    POSE_LEFT_EAR,
    POSE_LEFT_HIP,
    POSE_LEFT_SHOULDER,
    POSE_NOSE,
    POSE_RIGHT_EAR,
    POSE_RIGHT_HIP,
    POSE_RIGHT_SHOULDER,
    dist_2d,
    get_landmark,
    line_tilt_angle_deg,
    midpoint,
)


class PostureAnalyzer:
    """Analyses shoulder alignment, slouching, and forward/backward leaning."""

    def __init__(self, config: AnalysisConfig):
        self.config = config
        self._shoulder_tilt_ema = EMASmoother(config.angle_ema_alpha)
        self._shoulder_width_ema = EMASmoother(config.scale_ema_alpha)
        self._ear_ratio_ema = EMASmoother(config.scale_ema_alpha)
        self._nose_ratio_ema = EMASmoother(config.scale_ema_alpha)
        self._shoulder_z_ema = EMASmoother(config.scale_ema_alpha)

    def reset(self) -> None:
        self._shoulder_tilt_ema.reset()
        self._shoulder_width_ema.reset()
        self._ear_ratio_ema.reset()
        self._nose_ratio_ema.reset()
        self._shoulder_z_ema.reset()

    def extract_calibration_sample(self, landmarks: FrameLandmarks) -> Optional[Dict[str, float]]:
        """Extract neutral posture geometry for baseline calibration."""
        pose = landmarks.pose
        if not pose:
            return None
        aspect = landmarks.frame_width / max(landmarks.frame_height, 1)

        l_sh = get_landmark(
            pose, POSE_LEFT_SHOULDER, self.config.min_landmark_visibility,
            self.config.min_landmark_presence, self.config.frame_edge_margin,
        )
        r_sh = get_landmark(
            pose, POSE_RIGHT_SHOULDER, self.config.min_landmark_visibility,
            self.config.min_landmark_presence, self.config.frame_edge_margin,
        )
        if not l_sh or not r_sh:
            return None

        sh_width = dist_2d(l_sh, r_sh, aspect_ratio=aspect)
        if sh_width < 0.08:
            return None
        sh_mid = midpoint(l_sh, r_sh)

        sample: Dict[str, float] = {
            "shoulder_width": sh_width,
            "shoulder_mid_y": sh_mid.y,
            "shoulder_mid_z": sh_mid.z,
        }

        l_ear = get_landmark(
            pose, POSE_LEFT_EAR, self.config.min_landmark_visibility,
            self.config.min_landmark_presence, self.config.frame_edge_margin,
        )
        r_ear = get_landmark(
            pose, POSE_RIGHT_EAR, self.config.min_landmark_visibility,
            self.config.min_landmark_presence, self.config.frame_edge_margin,
        )
        if l_ear and r_ear:
            ear_mid = midpoint(l_ear, r_ear)
            sample["ear_to_shoulder_ratio"] = max(0.05, (sh_mid.y - ear_mid.y) / sh_width)

        nose = get_landmark(
            pose, POSE_NOSE, self.config.min_landmark_visibility,
            self.config.min_landmark_presence, self.config.frame_edge_margin,
        )
        if nose:
            sample["nose_to_shoulder_ratio"] = max(0.05, (sh_mid.y - nose.y) / sh_width)

        return sample

    def analyze(
        self,
        landmarks: FrameLandmarks,
        baseline: CalibrationBaseline,
    ) -> Dict[str, MetricResult]:
        pose = landmarks.pose
        if not pose:
            return {
                "shoulder_alignment": MetricResult.unavailable("pose_not_detected"),
                "slouching": MetricResult.unavailable("pose_not_detected"),
                "leaning": MetricResult.unavailable("pose_not_detected"),
            }

        aspect = landmarks.frame_width / max(landmarks.frame_height, 1)
        l_sh = get_landmark(
            pose, POSE_LEFT_SHOULDER, self.config.min_landmark_visibility,
            self.config.min_landmark_presence, self.config.frame_edge_margin,
        )
        r_sh = get_landmark(
            pose, POSE_RIGHT_SHOULDER, self.config.min_landmark_visibility,
            self.config.min_landmark_presence, self.config.frame_edge_margin,
        )

        if not l_sh or not r_sh:
            reason = "shoulders_out_of_frame"
            return {
                "shoulder_alignment": MetricResult.unavailable(reason),
                "slouching": MetricResult.unavailable(reason),
                "leaning": MetricResult.unavailable(reason),
            }

        sh_width_raw = dist_2d(l_sh, r_sh, aspect_ratio=aspect)
        if sh_width_raw < 0.05:
            reason = "shoulders_too_narrow_or_sideways"
            return {
                "shoulder_alignment": MetricResult.unavailable(reason),
                "slouching": MetricResult.unavailable(reason),
                "leaning": MetricResult.unavailable(reason),
            }

        sh_mid = midpoint(l_sh, r_sh)
        sh_tilt_raw = line_tilt_angle_deg(l_sh, r_sh, aspect_ratio=aspect)

        sh_tilt = self._shoulder_tilt_ema.update(sh_tilt_raw) or 0.0
        sh_width = self._shoulder_width_ema.update(sh_width_raw) or sh_width_raw
        sh_z = self._shoulder_z_ema.update(sh_mid.z) or sh_mid.z

        # 1. Shoulder alignment
        misaligned = abs(sh_tilt) >= self.config.shoulder_tilt_deg
        sh_label = "aligned"
        if misaligned:
            sh_label = "right_shoulder_lower" if sh_tilt > 0 else "left_shoulder_lower"

        shoulder_result = MetricResult(
            status=MetricStatus.DETECTED,
            detected=misaligned,
            value=round(sh_tilt, 2),
            label=sh_label,
            details={
                "tilt_deg": round(sh_tilt, 2),
                "shoulder_width": round(sh_width, 4),
            },
        )

        # 2. Slouching (neck/head compression relative to shoulder line)
        slouch_result = self._evaluate_slouching(pose, sh_mid, sh_width, baseline)

        # 3. Forward / backward leaning (calibrated scale delta + optional torso/waist reference)
        lean_result = self._evaluate_leaning(pose, sh_width, sh_z, baseline)

        return {
            "shoulder_alignment": shoulder_result,
            "slouching": slouch_result,
            "leaning": lean_result,
        }

    def _evaluate_slouching(
        self,
        pose,
        sh_mid,
        sh_width: float,
        baseline: CalibrationBaseline,
    ) -> MetricResult:
        l_ear = get_landmark(
            pose, POSE_LEFT_EAR, self.config.min_landmark_visibility,
            self.config.min_landmark_presence, self.config.frame_edge_margin,
        )
        r_ear = get_landmark(
            pose, POSE_RIGHT_EAR, self.config.min_landmark_visibility,
            self.config.min_landmark_presence, self.config.frame_edge_margin,
        )
        nose = get_landmark(
            pose, POSE_NOSE, self.config.min_landmark_visibility,
            self.config.min_landmark_presence, self.config.frame_edge_margin,
        )

        ear_ratio = None
        if l_ear and r_ear:
            ear_mid = midpoint(l_ear, r_ear)
            ear_ratio_raw = (sh_mid.y - ear_mid.y) / max(sh_width, 1e-4)
            ear_ratio = self._ear_ratio_ema.update(ear_ratio_raw)

        nose_ratio = None
        if nose:
            nose_ratio_raw = (sh_mid.y - nose.y) / max(sh_width, 1e-4)
            nose_ratio = self._nose_ratio_ema.update(nose_ratio_raw)

        if ear_ratio is None and nose_ratio is None:
            return MetricResult.unavailable("head_reference_missing_for_slouch")

        slouch_detected = False
        drop_score = 0.0
        details: Dict[str, float | str | bool] = {}

        if baseline.calibrated:
            if ear_ratio is not None and baseline.ear_to_shoulder_ratio:
                ear_drop = (baseline.ear_to_shoulder_ratio - ear_ratio) / baseline.ear_to_shoulder_ratio
                details["ear_ratio"] = round(ear_ratio, 3)
                details["ear_drop_pct"] = round(ear_drop * 100.0, 1)
                drop_score = max(drop_score, ear_drop)
                if ear_drop >= self.config.slouch_neck_ratio_drop:
                    slouch_detected = True

            if nose_ratio is not None and baseline.nose_to_shoulder_ratio:
                nose_drop = (baseline.nose_to_shoulder_ratio - nose_ratio) / baseline.nose_to_shoulder_ratio
                details["nose_ratio"] = round(nose_ratio, 3)
                details["nose_drop_pct"] = round(nose_drop * 100.0, 1)
                drop_score = max(drop_score, nose_drop)
                if nose_drop >= self.config.slouch_head_drop_ratio:
                    slouch_detected = True
        else:
            # Conservative uncalibrated fallback heuristic
            if ear_ratio is not None:
                details["ear_ratio"] = round(ear_ratio, 3)
                if ear_ratio < 0.28:
                    slouch_detected = True
            if nose_ratio is not None:
                details["nose_ratio"] = round(nose_ratio, 3)
                if nose_ratio < 0.30:
                    slouch_detected = True
            details["calibrated"] = False

        return MetricResult(
            status=MetricStatus.DETECTED,
            detected=slouch_detected,
            value=round(drop_score if baseline.calibrated else (ear_ratio or nose_ratio or 0.0), 3),
            label="slouching" if slouch_detected else "upright",
            details=details,
        )

    def _evaluate_leaning(
        self,
        pose,
        sh_width: float,
        sh_z: float,
        baseline: CalibrationBaseline,
    ) -> MetricResult:
        if not baseline.calibrated or not baseline.shoulder_width:
            return MetricResult.unavailable("awaiting_posture_calibration")

        scale_delta = (sh_width - baseline.shoulder_width) / baseline.shoulder_width
        z_delta = (baseline.shoulder_mid_z - sh_z) if baseline.shoulder_mid_z is not None else 0.0

        # Waist/hip visibility is optional for Phase 1 head-to-waist framing
        l_hip = get_landmark(
            pose, POSE_LEFT_HIP, self.config.min_landmark_visibility,
            self.config.min_landmark_presence, self.config.frame_edge_margin,
        )
        r_hip = get_landmark(
            pose, POSE_RIGHT_HIP, self.config.min_landmark_visibility,
            self.config.min_landmark_presence, self.config.frame_edge_margin,
        )
        waist_visible = bool(l_hip and r_hip)

        leaning_forward = scale_delta >= self.config.lean_forward_scale_delta
        leaning_backward = scale_delta <= -self.config.lean_backward_scale_delta

        # Confirm lean label
        if leaning_forward:
            label = "leaning_forward"
        elif leaning_backward:
            label = "leaning_backward"
        else:
            label = "neutral"

        return MetricResult(
            status=MetricStatus.DETECTED,
            detected=(leaning_forward or leaning_backward),
            value=round(scale_delta, 3),
            label=label,
            details={
                "scale_delta_pct": round(scale_delta * 100.0, 1),
                "z_delta": round(z_delta, 3),
                "waist_visible": waist_visible,
            },
        )
