"""Arm/hand movement energy, face/hair touching, and near-face proximity analyzer."""

from __future__ import annotations

from collections import deque
from typing import Deque, Dict, List, Optional, Tuple

from ..config import AnalysisConfig
from ..smoothing import EMASmoother
from ..types import FrameLandmarks, LandmarkPoint, MetricResult, MetricStatus
from .geometry import (
    FACE_CHIN,
    FACE_FOREHEAD_TOP,
    FACE_LEFT_CHEEK,
    FACE_LEFT_TEMPLE,
    FACE_NOSE_TIP,
    FACE_RIGHT_CHEEK,
    FACE_RIGHT_TEMPLE,
    HAND_FINGERTIP_INDICES,
    HAND_WRIST,
    POSE_LEFT_SHOULDER,
    POSE_LEFT_WRIST,
    POSE_RIGHT_SHOULDER,
    POSE_RIGHT_WRIST,
    dist_2d,
    get_landmark,
    point_to_face_oval_distance,
)


class HandBehaviorAnalyzer:
    """Detects excessive arm/hand movement, hands near face, face touching, and hair touching."""

    def __init__(self, config: AnalysisConfig):
        self.config = config
        self._prev_wrists: Dict[str, Tuple[float, LandmarkPoint]] = {}
        self._speed_ema = EMASmoother(config.velocity_ema_alpha)
        self._speed_history: Deque[Tuple[float, float]] = deque()

    def reset(self) -> None:
        self._prev_wrists.clear()
        self._speed_ema.reset()
        self._speed_history.clear()

    def analyze(self, landmarks: FrameLandmarks) -> Dict[str, MetricResult]:
        aspect = landmarks.frame_width / max(landmarks.frame_height, 1)
        sh_width = self._get_shoulder_width(landmarks, aspect)

        movement_result = self._analyze_movement(landmarks, aspect, sh_width)
        proximity_results = self._analyze_face_hair_proximity(landmarks, aspect)

        return {
            "arm_hand_movement": movement_result,
            **proximity_results,
        }

    def _get_shoulder_width(self, landmarks: FrameLandmarks, aspect: float) -> float:
        if landmarks.pose:
            l_sh = get_landmark(
                landmarks.pose, POSE_LEFT_SHOULDER, self.config.min_landmark_visibility,
                self.config.min_landmark_presence, self.config.frame_edge_margin,
            )
            r_sh = get_landmark(
                landmarks.pose, POSE_RIGHT_SHOULDER, self.config.min_landmark_visibility,
                self.config.min_landmark_presence, self.config.frame_edge_margin,
            )
            if l_sh and r_sh:
                w = dist_2d(l_sh, r_sh, aspect_ratio=aspect)
                if w > 0.05:
                    return w
        return 0.25  # safe normalized fallback when shoulders temporarily clipped

    def _analyze_movement(
        self,
        landmarks: FrameLandmarks,
        aspect: float,
        sh_width: float,
    ) -> MetricResult:
        ts = landmarks.timestamp_sec
        tracked_points: Dict[str, LandmarkPoint] = {}

        # Prefer MediaPipe Pose wrists (consistent left/right identity)
        if landmarks.pose:
            l_wrist = get_landmark(
                landmarks.pose, POSE_LEFT_WRIST, self.config.min_landmark_visibility,
                self.config.min_landmark_presence, self.config.frame_edge_margin,
            )
            r_wrist = get_landmark(
                landmarks.pose, POSE_RIGHT_WRIST, self.config.min_landmark_visibility,
                self.config.min_landmark_presence, self.config.frame_edge_margin,
            )
            if l_wrist:
                tracked_points["left_wrist"] = l_wrist
            if r_wrist:
                tracked_points["right_wrist"] = r_wrist

        # If pose wrists aren't visible, fall back to HandLandmarker wrists
        if not tracked_points and landmarks.hands:
            for idx, hand in enumerate(landmarks.hands):
                if len(hand) > HAND_WRIST:
                    tracked_points[f"hand_{idx}"] = hand[HAND_WRIST]

        if not tracked_points:
            # Clear stale wrist history so next appearance doesn't create a velocity spike
            self._prev_wrists.clear()
            return MetricResult.unavailable("wrists_and_hands_not_visible")

        total_speed = 0.0
        measured_count = 0

        for key, pt in tracked_points.items():
            prev = self._prev_wrists.get(key)
            self._prev_wrists[key] = (ts, pt)
            if prev is None:
                continue
            prev_ts, prev_pt = prev
            dt = ts - prev_ts
            if 0.01 <= dt <= 0.6:
                norm_dist = dist_2d(prev_pt, pt, aspect_ratio=aspect) / max(sh_width, 1e-4)
                total_speed += norm_dist / dt
                measured_count += 1

        # Drop vanished keys
        for old_key in list(self._prev_wrists.keys()):
            if old_key not in tracked_points:
                del self._prev_wrists[old_key]

        if measured_count == 0:
            return MetricResult(
                status=MetricStatus.DETECTED,
                detected=False,
                value=0.0,
                label="initializing",
                details={"tracked_points": list(tracked_points.keys())},
            )

        smoothed_speed = self._speed_ema.update(total_speed) or 0.0
        self._speed_history.append((ts, smoothed_speed))
        window_cutoff = ts - self.config.sustained_movement_window_sec
        while self._speed_history and self._speed_history[0][0] < window_cutoff:
            self._speed_history.popleft()

        window_avg = (
            sum(s for _, s in self._speed_history) / len(self._speed_history)
            if self._speed_history
            else smoothed_speed
        )
        excessive = window_avg >= self.config.excessive_movement_velocity

        return MetricResult(
            status=MetricStatus.DETECTED,
            detected=excessive,
            value=round(window_avg, 3),
            label="excessive_movement" if excessive else "normal",
            details={
                "instant_speed": round(smoothed_speed, 3),
                "window_avg_speed": round(window_avg, 3),
                "tracked_points": list(tracked_points.keys()),
            },
        )

    def _analyze_face_hair_proximity(
        self,
        landmarks: FrameLandmarks,
        aspect: float,
    ) -> Dict[str, MetricResult]:
        face = landmarks.face
        if not face or len(face) <= max(FACE_RIGHT_CHEEK, FACE_RIGHT_TEMPLE, FACE_CHIN):
            reason = "face_landmarks_not_visible"
            return {
                "hand_near_face": MetricResult.unavailable(reason),
                "face_touching": MetricResult.unavailable(reason),
                "hair_touching": MetricResult.unavailable(reason),
            }

        # Note: if no hands are visible in frame, hands are NOT touching the face.
        # (We report status=DETECTED with detected=False rather than UNAVAILABLE when the
        # face is clearly visible, because an unobstructed face means no hand touch.)
        if not landmarks.hands:
            return {
                "hand_near_face": MetricResult(
                    status=MetricStatus.DETECTED,
                    detected=False,
                    value=None,
                    label="no_hands_in_frame",
                ),
                "face_touching": MetricResult(
                    status=MetricStatus.DETECTED,
                    detected=False,
                    value=None,
                    label="no_hands_in_frame",
                ),
                "hair_touching": MetricResult(
                    status=MetricStatus.DETECTED,
                    detected=False,
                    value=None,
                    label="no_hands_in_frame",
                ),
            }

        left_cheek = face[FACE_LEFT_CHEEK]
        right_cheek = face[FACE_RIGHT_CHEEK]
        forehead = face[FACE_FOREHEAD_TOP]
        chin = face[FACE_CHIN]
        nose = face[FACE_NOSE_TIP]
        left_temple = face[FACE_LEFT_TEMPLE]
        right_temple = face[FACE_RIGHT_TEMPLE]

        face_width = max(dist_2d(left_cheek, right_cheek, aspect_ratio=aspect), 0.04)
        face_height = max(abs(chin.y - forehead.y), 0.05)

        # Synthetic crown/hairline target points above forehead and temples
        crown_center = LandmarkPoint(
            x=forehead.x,
            y=max(0.0, forehead.y - 0.35 * face_height),
            z=forehead.z,
        )
        left_hair = LandmarkPoint(
            x=left_temple.x,
            y=max(0.0, left_temple.y - 0.25 * face_height),
            z=left_temple.z,
        )
        right_hair = LandmarkPoint(
            x=right_temple.x,
            y=max(0.0, right_temple.y - 0.25 * face_height),
            z=right_temple.z,
        )
        hair_targets: List[LandmarkPoint] = [
            forehead,
            crown_center,
            left_temple,
            right_temple,
            left_hair,
            right_hair,
        ]

        min_center_dist = float("inf")
        min_face_dist = float("inf")
        min_hair_dist = float("inf")

        for hand in landmarks.hands:
            # Check all fingertips + wrist for near-face; fingertips for touch precision
            for idx in HAND_FINGERTIP_INDICES:
                if idx >= len(hand):
                    continue
                tip = hand[idx]
                c_dist = dist_2d(tip, nose, aspect_ratio=aspect) / face_width
                f_dist = point_to_face_oval_distance(tip, face, aspect_ratio=aspect) / face_width
                h_dist = min(dist_2d(tip, ht, aspect_ratio=aspect) for ht in hair_targets) / face_width

                min_center_dist = min(min_center_dist, c_dist)
                min_face_dist = min(min_face_dist, f_dist)
                min_hair_dist = min(min_hair_dist, h_dist)

            if len(hand) > HAND_WRIST:
                wrist = hand[HAND_WRIST]
                min_center_dist = min(
                    min_center_dist, dist_2d(wrist, nose, aspect_ratio=aspect) / face_width
                )

        near_face = min_center_dist <= self.config.near_face_distance_ratio
        # Distinguish hair zone (higher/temple) from face zone (cheek/nose/mouth/chin)
        hair_touch = min_hair_dist <= self.config.hair_touch_distance_ratio
        face_touch = min_face_dist <= self.config.face_touch_distance_ratio and not (
            hair_touch and min_hair_dist + 0.08 < min_face_dist
        )

        return {
            "hand_near_face": MetricResult(
                status=MetricStatus.DETECTED,
                detected=near_face,
                value=round(min_center_dist, 3),
                label="near_face" if near_face else "clear",
                details={"distance_ratio": round(min_center_dist, 3)},
            ),
            "face_touching": MetricResult(
                status=MetricStatus.DETECTED,
                detected=face_touch,
                value=round(min_face_dist, 3),
                label="face_touch" if face_touch else "clear",
                details={"distance_ratio": round(min_face_dist, 3)},
            ),
            "hair_touching": MetricResult(
                status=MetricStatus.DETECTED,
                detected=hair_touch,
                value=round(min_hair_dist, 3),
                label="hair_touch" if hair_touch else "clear",
                details={"distance_ratio": round(min_hair_dist, 3)},
            ),
        }
