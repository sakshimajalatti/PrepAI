"""Head tilt (roll/pitch/yaw) and frame positioning analyzer."""

from __future__ import annotations

import math
from typing import Dict, Optional, Tuple

from ..config import AnalysisConfig
from ..smoothing import EMASmoother
from ..types import CalibrationBaseline, FrameLandmarks, MetricResult, MetricStatus
from .geometry import (
    FACE_CHIN,
    FACE_FOREHEAD_TOP,
    FACE_LEFT_CHEEK,
    FACE_LEFT_EYE_OUTER,
    FACE_NOSE_TIP,
    FACE_RIGHT_CHEEK,
    FACE_RIGHT_EYE_OUTER,
    POSE_LEFT_EAR,
    POSE_LEFT_EYE,
    POSE_NOSE,
    POSE_RIGHT_EAR,
    POSE_RIGHT_EYE,
    get_landmark,
    line_tilt_angle_deg,
    midpoint,
    rotation_matrix_to_euler_deg,
)


class HeadPoseAnalyzer:
    """Estimates head roll, pitch, yaw, tilt events, and head positioning in frame."""

    def __init__(self, config: AnalysisConfig):
        self.config = config
        self._roll_ema = EMASmoother(config.angle_ema_alpha)
        self._pitch_ema = EMASmoother(config.angle_ema_alpha)
        self._yaw_ema = EMASmoother(config.angle_ema_alpha)
        self._last_angles_deg: Optional[Tuple[float, float, float]] = None  # (pitch, yaw, roll)

    @property
    def last_angles_deg(self) -> Optional[Tuple[float, float, float]]:
        return self._last_angles_deg

    def reset(self) -> None:
        self._roll_ema.reset()
        self._pitch_ema.reset()
        self._yaw_ema.reset()
        self._last_angles_deg = None

    def analyze(
        self,
        landmarks: FrameLandmarks,
        baseline: CalibrationBaseline,
    ) -> Dict[str, MetricResult]:
        aspect = landmarks.frame_width / max(landmarks.frame_height, 1)
        angles = self._estimate_head_angles(landmarks, aspect)
        head_center = self._estimate_head_center(landmarks)

        results: Dict[str, MetricResult] = {}

        if angles is None:
            self._last_angles_deg = None
            results["head_tilt"] = MetricResult.unavailable("head_landmarks_not_visible")
        else:
            raw_pitch, raw_yaw, raw_roll = angles
            pitch = self._pitch_ema.update(raw_pitch) or 0.0
            yaw = self._yaw_ema.update(raw_yaw) or 0.0
            roll = self._roll_ema.update(raw_roll) or 0.0
            self._last_angles_deg = (pitch, yaw, roll)

            rel_pitch = pitch - (baseline.head_pitch_deg if baseline.calibrated else 0.0)
            rel_yaw = yaw - (baseline.head_yaw_deg if baseline.calibrated else 0.0)
            rel_roll = roll - (baseline.head_roll_deg if baseline.calibrated else 0.0)

            tilted_roll = abs(rel_roll) >= self.config.head_tilt_roll_deg
            tilted_up = rel_pitch <= -self.config.head_tilt_pitch_up_deg
            tilted_down = rel_pitch >= self.config.head_tilt_pitch_down_deg

            label = "neutral"
            if tilted_roll:
                label = "tilted_sideways"
            elif tilted_down:
                label = "looking_down"
            elif tilted_up:
                label = "tilted_up"

            results["head_tilt"] = MetricResult(
                status=MetricStatus.DETECTED,
                detected=(tilted_roll or tilted_up or tilted_down),
                value=round(rel_roll, 2),
                label=label,
                details={
                    "pitch_deg": round(pitch, 2),
                    "yaw_deg": round(yaw, 2),
                    "roll_deg": round(roll, 2),
                    "relative_pitch_deg": round(rel_pitch, 2),
                    "relative_yaw_deg": round(rel_yaw, 2),
                    "relative_roll_deg": round(rel_roll, 2),
                },
            )

        if head_center is None:
            results["head_positioning"] = MetricResult.unavailable("head_center_not_visible")
        else:
            cx, cy = head_center
            dx = cx - 0.5
            off_center_h = abs(dx) > self.config.head_off_center_ratio
            too_high = cy < self.config.head_too_high_y
            too_low = cy > self.config.head_too_low_y
            off_center = off_center_h or too_high or too_low

            pos_label = "centered"
            if too_high:
                pos_label = "too_high"
            elif too_low:
                pos_label = "too_low"
            elif off_center_h:
                pos_label = "off_center_left" if dx < 0 else "off_center_right"

            results["head_positioning"] = MetricResult(
                status=MetricStatus.DETECTED,
                detected=off_center,
                value=round(dx, 3),
                label=pos_label,
                details={
                    "center_x": round(cx, 3),
                    "center_y": round(cy, 3),
                },
            )

        return results

    def _estimate_head_angles(
        self, landmarks: FrameLandmarks, aspect: float
    ) -> Optional[Tuple[float, float, float]]:
        """Prefer FaceLandmarker 4x4 transformation matrix; fall back to geometric pose."""
        if landmarks.facial_transformation_matrix is not None:
            try:
                return rotation_matrix_to_euler_deg(landmarks.facial_transformation_matrix)
            except (IndexError, TypeError, ValueError):
                pass

        # Fallback 1: FaceLandmarker 2D geometry
        face = landmarks.face
        if face and len(face) > max(FACE_RIGHT_CHEEK, FACE_RIGHT_EYE_OUTER, FACE_CHIN):
            left_eye = face[FACE_LEFT_EYE_OUTER]
            right_eye = face[FACE_RIGHT_EYE_OUTER]
            nose = face[FACE_NOSE_TIP]
            left_cheek = face[FACE_LEFT_CHEEK]
            right_cheek = face[FACE_RIGHT_CHEEK]
            forehead = face[FACE_FOREHEAD_TOP]
            chin = face[FACE_CHIN]

            roll = line_tilt_angle_deg(left_eye, right_eye, aspect_ratio=aspect)
            cheek_mid = midpoint(left_cheek, right_cheek)
            face_w = max(abs(right_cheek.x - left_cheek.x) * aspect, 1e-4)
            face_h = max(abs(chin.y - forehead.y), 1e-4)

            yaw_ratio = ((nose.x - cheek_mid.x) * aspect) / (face_w * 0.5)
            yaw = max(-65.0, min(65.0, yaw_ratio * 48.0))

            face_mid_y = (forehead.y + chin.y) * 0.5
            pitch_ratio = (nose.y - face_mid_y) / (face_h * 0.5)
            # Neutral nose sits slightly below mid-face; subtract small baseline offset
            pitch = max(-55.0, min(55.0, (pitch_ratio - 0.08) * 55.0))
            return (pitch, yaw, roll)

        # Fallback 2: BlazePose ear/eye/nose landmarks
        pose = landmarks.pose
        if pose:
            left_ear = get_landmark(
                pose,
                POSE_LEFT_EAR,
                self.config.min_landmark_visibility,
                self.config.min_landmark_presence,
                self.config.frame_edge_margin,
            )
            right_ear = get_landmark(
                pose,
                POSE_RIGHT_EAR,
                self.config.min_landmark_visibility,
                self.config.min_landmark_presence,
                self.config.frame_edge_margin,
            )
            left_eye = get_landmark(
                pose,
                POSE_LEFT_EYE,
                self.config.min_landmark_visibility,
                self.config.min_landmark_presence,
                self.config.frame_edge_margin,
            )
            right_eye = get_landmark(
                pose,
                POSE_RIGHT_EYE,
                self.config.min_landmark_visibility,
                self.config.min_landmark_presence,
                self.config.frame_edge_margin,
            )
            nose = get_landmark(
                pose,
                POSE_NOSE,
                self.config.min_landmark_visibility,
                self.config.min_landmark_presence,
                self.config.frame_edge_margin,
            )
            if left_eye and right_eye:
                roll = line_tilt_angle_deg(left_eye, right_eye, aspect_ratio=aspect)
            elif left_ear and right_ear:
                roll = line_tilt_angle_deg(left_ear, right_ear, aspect_ratio=aspect)
            else:
                return None

            yaw = 0.0
            pitch = 0.0
            if left_ear and right_ear and nose:
                ear_mid = midpoint(left_ear, right_ear)
                ear_span = max(math.hypot((right_ear.x - left_ear.x) * aspect, right_ear.y - left_ear.y), 1e-4)
                yaw = max(-65.0, min(65.0, (((nose.x - ear_mid.x) * aspect) / (ear_span * 0.5)) * 45.0))
                pitch = max(-50.0, min(50.0, ((nose.y - ear_mid.y) / ear_span) * 55.0))
            return (pitch, yaw, roll)

        return None

    def _estimate_head_center(self, landmarks: FrameLandmarks) -> Optional[Tuple[float, float]]:
        if landmarks.face and len(landmarks.face) > FACE_NOSE_TIP:
            nose = landmarks.face[FACE_NOSE_TIP]
            return (nose.x, nose.y)
        if landmarks.pose:
            nose = get_landmark(
                landmarks.pose,
                POSE_NOSE,
                self.config.min_landmark_visibility,
                self.config.min_landmark_presence,
                self.config.frame_edge_margin,
                require_in_frame=False,
            )
            if nose:
                return (nose.x, nose.y)
        return None
