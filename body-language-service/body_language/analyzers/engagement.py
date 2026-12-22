"""Approximate camera engagement analyzer combining head orientation and iris gaze."""

from __future__ import annotations

from typing import Dict, Optional, Tuple

from ..config import AnalysisConfig
from ..smoothing import EMASmoother
from ..types import CalibrationBaseline, FrameLandmarks, MetricResult, MetricStatus
from .geometry import (
    FACE_LEFT_EYE_INNER,
    FACE_LEFT_EYE_OUTER,
    FACE_LEFT_IRIS_CENTER,
    FACE_RIGHT_EYE_INNER,
    FACE_RIGHT_EYE_OUTER,
    FACE_RIGHT_IRIS_CENTER,
)


class EngagementAnalyzer:
    """Estimates approximate camera engagement from head yaw/pitch and iris position."""

    def __init__(self, config: AnalysisConfig):
        self.config = config
        self._gaze_h_ema = EMASmoother(config.gaze_ema_alpha)
        self._score_ema = EMASmoother(config.gaze_ema_alpha)

    def reset(self) -> None:
        self._gaze_h_ema.reset()
        self._score_ema.reset()

    def analyze(
        self,
        landmarks: FrameLandmarks,
        head_angles_deg: Optional[Tuple[float, float, float]],
        baseline: CalibrationBaseline,
    ) -> Dict[str, MetricResult]:
        if head_angles_deg is None:
            return {
                "camera_engagement": MetricResult.unavailable("head_orientation_not_available")
            }

        pitch, yaw, _roll = head_angles_deg
        rel_pitch = pitch - (baseline.head_pitch_deg if baseline.calibrated else 0.0)
        rel_yaw = yaw - (baseline.head_yaw_deg if baseline.calibrated else 0.0)

        # Component 1: Head orientation alignment (0 -> 100)
        yaw_ratio = min(1.0, abs(rel_yaw) / max(self.config.engagement_yaw_limit_deg * 1.5, 1.0))
        pitch_ratio = min(1.0, abs(rel_pitch) / max(self.config.engagement_pitch_limit_deg * 1.5, 1.0))
        head_score = max(0.0, 100.0 * (1.0 - (0.6 * yaw_ratio + 0.4 * pitch_ratio)))

        # Component 2: Iris gaze estimation (when 478-point FaceLandmarker irises exist)
        gaze_offset = self._estimate_iris_offset(landmarks)
        gaze_available = gaze_offset is not None
        gaze_score = None

        if gaze_available:
            smoothed_gaze = self._gaze_h_ema.update(gaze_offset) or 0.0
            gaze_ratio = min(1.0, abs(smoothed_gaze) / max(self.config.gaze_offset_limit * 1.5, 0.01))
            gaze_score = max(0.0, 100.0 * (1.0 - gaze_ratio))
            raw_score = 0.65 * head_score + 0.35 * gaze_score
            gaze_off = abs(smoothed_gaze) > self.config.gaze_offset_limit
        else:
            raw_score = head_score
            gaze_off = False

        score = self._score_ema.update(raw_score) or raw_score
        head_away = (
            abs(rel_yaw) > self.config.engagement_yaw_limit_deg
            or abs(rel_pitch) > self.config.engagement_pitch_limit_deg
        )
        low_engagement = head_away or gaze_off or score < 55.0

        label = "engaged"
        if low_engagement:
            if abs(rel_yaw) > self.config.engagement_yaw_limit_deg:
                label = "looking_away"
            elif rel_pitch > self.config.engagement_pitch_limit_deg:
                label = "looking_down"
            elif gaze_off:
                label = "gaze_off_camera"
            else:
                label = "low_engagement"

        return {
            "camera_engagement": MetricResult(
                status=MetricStatus.DETECTED,
                detected=low_engagement,
                value=round(score, 1),
                label=label,
                details={
                    "head_score": round(head_score, 1),
                    "gaze_score": round(gaze_score, 1) if gaze_score is not None else None,
                    "gaze_estimation_available": gaze_available,
                    "relative_yaw_deg": round(rel_yaw, 2),
                    "relative_pitch_deg": round(rel_pitch, 2),
                    "iris_offset": round(gaze_offset, 3) if gaze_offset is not None else None,
                },
            )
        }

    @staticmethod
    def _estimate_iris_offset(landmarks: FrameLandmarks) -> Optional[float]:
        """Compute normalized horizontal iris offset from eye center (-0.5..+0.5)."""
        face = landmarks.face
        if not face or len(face) <= FACE_RIGHT_IRIS_CENTER:
            return None

        offsets = []
        for outer_idx, inner_idx, iris_idx in (
            (FACE_LEFT_EYE_OUTER, FACE_LEFT_EYE_INNER, FACE_LEFT_IRIS_CENTER),
            (FACE_RIGHT_EYE_INNER, FACE_RIGHT_EYE_OUTER, FACE_RIGHT_IRIS_CENTER),
        ):
            outer = face[outer_idx]
            inner = face[inner_idx]
            iris = face[iris_idx]
            eye_width = abs(inner.x - outer.x)
            if eye_width < 1e-4:
                continue
            eye_center_x = (outer.x + inner.x) * 0.5
            offsets.append((iris.x - eye_center_x) / eye_width)

        if not offsets:
            return None
        return sum(offsets) / len(offsets)
