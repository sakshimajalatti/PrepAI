"""Structured data types shared across all analyzers, tracker, and API layers."""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from enum import Enum
from typing import Any, Dict, List, Optional


class MetricStatus(str, Enum):
    DETECTED = "detected"
    UNAVAILABLE = "unavailable"


@dataclass(frozen=True)
class LandmarkPoint:
    """Single normalized 3D landmark (x, y in [0, 1] relative to image width/height)."""

    x: float
    y: float
    z: float = 0.0
    visibility: float = 1.0
    presence: float = 1.0


@dataclass
class FrameLandmarks:
    """Normalized landmark container extracted from MediaPipe Pose, Face, and Hands."""

    timestamp_sec: float
    frame_width: int
    frame_height: int
    pose: Optional[List[LandmarkPoint]] = None
    face: Optional[List[LandmarkPoint]] = None
    hands: List[List[LandmarkPoint]] = field(default_factory=list)
    facial_transformation_matrix: Optional[List[List[float]]] = None  # 4x4 matrix when available
    people_count: int = 0


@dataclass
class MetricResult:
    """Outcome of a single analyzer metric for one frame."""

    status: MetricStatus
    detected: bool = False  # raw frame-level trigger before temporal hysteresis
    value: Optional[float] = None
    label: str = "ok"
    reason: Optional[str] = None  # populated when status == UNAVAILABLE
    details: Dict[str, Any] = field(default_factory=dict)

    @classmethod
    def unavailable(cls, reason: str, details: Optional[Dict[str, Any]] = None) -> "MetricResult":
        return cls(
            status=MetricStatus.UNAVAILABLE,
            detected=False,
            value=None,
            label="unavailable",
            reason=reason,
            details=details or {},
        )

    def to_dict(self) -> Dict[str, Any]:
        return {
            "status": self.status.value,
            "detected": self.detected,
            "value": round(self.value, 4) if isinstance(self.value, float) else self.value,
            "label": self.label,
            "reason": self.reason,
            "details": self.details,
        }


@dataclass
class FramingStatus:
    """Upper-body camera framing assessment (head to waist)."""

    status: str  # "optimal" | "partial" | "too_close" | "too_far" | "off_center" | "no_person"
    face_visible: bool = False
    shoulders_visible: bool = False
    elbows_visible: bool = False
    wrists_visible: bool = False
    waist_visible: bool = False
    hands_visible_count: int = 0
    guidance: str = ""

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass
class CalibrationBaseline:
    """Neutral upper-body posture reference captured per student/session."""

    calibrated: bool = False
    samples_collected: int = 0
    shoulder_width: Optional[float] = None
    shoulder_mid_y: Optional[float] = None
    shoulder_mid_z: Optional[float] = None
    ear_to_shoulder_ratio: Optional[float] = None  # vertical ear->shoulder / shoulder_width
    nose_to_shoulder_ratio: Optional[float] = None  # vertical nose->shoulder / shoulder_width
    head_pitch_deg: float = 0.0
    head_yaw_deg: float = 0.0
    head_roll_deg: float = 0.0

    def to_dict(self) -> Dict[str, Any]:
        return {
            k: round(v, 4) if isinstance(v, float) else v
            for k, v in asdict(self).items()
        }


@dataclass
class BehaviorEventStats:
    """Temporal statistics for a single behavior over the analysis session."""

    behavior: str
    active: bool  # confirmed active after multi-frame hysteresis
    available: bool
    event_count: int
    current_duration_sec: float
    total_duration_sec: float
    percentage_of_observed: float
    events_in_window: int
    events_per_minute: float
    observed_duration_sec: float

    def to_dict(self) -> Dict[str, Any]:
        return {
            "behavior": self.behavior,
            "active": self.active,
            "available": self.available,
            "event_count": self.event_count,
            "current_duration_sec": round(self.current_duration_sec, 2),
            "total_duration_sec": round(self.total_duration_sec, 2),
            "percentage_of_observed": round(self.percentage_of_observed, 1),
            "events_in_window": self.events_in_window,
            "events_per_minute": round(self.events_per_minute, 2),
            "observed_duration_sec": round(self.observed_duration_sec, 2),
        }


@dataclass
class FrameAnalysis:
    """Complete Phase 1 analysis payload returned for each processed frame."""

    timestamp_sec: float
    frame_index: int
    workflow_context: str
    framing: FramingStatus
    calibrated: bool
    calibration_progress: float  # 0.0 -> 1.0
    metrics: Dict[str, MetricResult]
    behaviors: Dict[str, BehaviorEventStats]
    active_alerts: List[str]
    camera_engagement_score: Optional[float]  # 0.0 -> 100.0 when detectable
    repetitive_face_or_hair_touch: bool
    raw_landmarks_summary: Dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "timestamp_sec": round(self.timestamp_sec, 3),
            "frame_index": self.frame_index,
            "workflow_context": self.workflow_context,
            "framing": self.framing.to_dict(),
            "calibrated": self.calibrated,
            "calibration_progress": round(self.calibration_progress, 2),
            "metrics": {k: v.to_dict() for k, v in self.metrics.items()},
            "behaviors": {k: v.to_dict() for k, v in self.behaviors.items()},
            "active_alerts": self.active_alerts,
            "camera_engagement_score": (
                round(self.camera_engagement_score, 1)
                if self.camera_engagement_score is not None
                else None
            ),
            "repetitive_face_or_hair_touch": self.repetitive_face_or_hair_touch,
            "raw_landmarks_summary": self.raw_landmarks_summary,
        }


@dataclass
class SessionSummary:
    """Aggregated report over an entire session (for Phase 2/3 integration)."""

    session_id: str
    workflow_context: str
    duration_sec: float
    frames_processed: int
    calibrated: bool
    baseline: CalibrationBaseline
    avg_camera_engagement_score: Optional[float]
    behaviors: Dict[str, BehaviorEventStats]
    repetitive_face_touch_detected: bool
    repetitive_hair_touch_detected: bool
    notes: List[str] = field(default_factory=list)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "session_id": self.session_id,
            "workflow_context": self.workflow_context,
            "duration_sec": round(self.duration_sec, 2),
            "frames_processed": self.frames_processed,
            "calibrated": self.calibrated,
            "baseline": self.baseline.to_dict(),
            "avg_camera_engagement_score": (
                round(self.avg_camera_engagement_score, 1)
                if self.avg_camera_engagement_score is not None
                else None
            ),
            "behaviors": {k: v.to_dict() for k, v in self.behaviors.items()},
            "repetitive_face_touch_detected": self.repetitive_face_touch_detected,
            "repetitive_hair_touch_detected": self.repetitive_hair_touch_detected,
            "notes": self.notes,
        }
