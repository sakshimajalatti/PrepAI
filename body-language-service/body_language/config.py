"""Centralized configuration for upper-body language analysis thresholds."""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict

DEFAULT_MODELS_DIR = Path(__file__).resolve().parent.parent / "models"


@dataclass
class BehaviorThresholds:
    """Temporal hysteresis thresholds for a single detected behavior."""

    min_active_sec: float = 0.6
    grace_period_sec: float = 0.35
    rolling_window_sec: float = 60.0


@dataclass
class AnalysisConfig:
    """All tuning parameters for Phase 1 upper-body MediaPipe analysis.

    Defaults are calibrated for a standard head-to-waist webcam view.
    """

    # ---- Model paths (MediaPipe Tasks Vision .task bundles) ----
    models_dir: Path = DEFAULT_MODELS_DIR
    pose_model_path: Path | None = None
    face_model_path: Path | None = None
    hand_model_path: Path | None = None

    # ---- MediaPipe confidence thresholds ----
    min_pose_detection_confidence: float = 0.45
    min_pose_presence_confidence: float = 0.45
    min_pose_tracking_confidence: float = 0.45
    min_face_detection_confidence: float = 0.35
    min_face_presence_confidence: float = 0.35
    min_face_tracking_confidence: float = 0.4
    min_hand_detection_confidence: float = 0.5
    min_hand_presence_confidence: float = 0.5
    min_hand_tracking_confidence: float = 0.5
    max_num_hands: int = 2

    # ---- Landmark visibility & frame-margin checks ----
    min_landmark_visibility: float = 0.5
    min_landmark_presence: float = 0.5
    frame_edge_margin: float = 0.02  # landmarks outside [0.02, 0.98] treated as clipped

    # ---- Signal smoothing (EMA alpha: higher = faster response, lower = smoother) ----
    angle_ema_alpha: float = 0.60
    scale_ema_alpha: float = 0.50
    velocity_ema_alpha: float = 0.55
    gaze_ema_alpha: float = 0.55

    # ---- Head tilt & positioning ----
    head_tilt_roll_deg: float = 12.0  # lateral ear/eye tilt
    head_tilt_pitch_up_deg: float = 15.0  # chin tilted up
    head_tilt_pitch_down_deg: float = 18.0  # looking down at desk/notes
    head_turn_yaw_deg: float = 22.0  # head turned away left/right
    head_off_center_ratio: float = 0.22  # horizontal distance from frame center
    head_too_high_y: float = 0.06  # top of head near top border
    head_too_low_y: float = 0.62  # head sitting too low in frame

    # ---- Shoulder alignment & slouching ----
    shoulder_tilt_deg: float = 8.0  # uneven left vs right shoulder angle
    slouch_neck_ratio_drop: float = 0.16  # relative drop in ear-to-shoulder vertical span
    slouch_head_drop_ratio: float = 0.14  # nose moves closer to shoulder line
    slouch_shoulder_round_z: float = 0.08  # forward shoulder rounding heuristic (z diff)

    # ---- Forward & backward leaning ----
    lean_forward_scale_delta: float = 0.15  # shoulder width increases >= 15% vs baseline
    lean_backward_scale_delta: float = 0.14  # shoulder width decreases >= 14% vs baseline
    lean_z_delta: float = 0.10  # fallback z-depth delta when calibrated

    # ---- Arm & hand movement energy ----
    # Velocity is normalized to shoulder width per second (resolution-independent)
    excessive_movement_velocity: float = 1.65  # combined wrist/hand speed in shoulder-widths/sec
    sustained_movement_window_sec: float = 1.5

    # ---- Face / hair / near-face hand proximity ----
    # Distances are normalized to face width (inter-temple / cheek width)
    near_face_distance_ratio: float = 1.15  # hand within 1.15x face width of face center
    face_touch_distance_ratio: float = 0.58  # fingertip close to face oval / cheek / chin / nose
    hair_touch_distance_ratio: float = 0.62  # fingertip near forehead / temples / crown zone
    repetitive_touch_min_events: int = 3  # >= 3 touch episodes inside rolling window

    # ---- Camera engagement (head pose + iris gaze) ----
    engagement_yaw_limit_deg: float = 20.0
    engagement_pitch_limit_deg: float = 18.0
    gaze_offset_limit: float = 0.28  # normalized iris offset from eye center (0 = center)

    # ---- Auto-calibration ----
    auto_calibrate_frames: int = 5  # valid neutral frames collected on startup

    # ---- Per-behavior temporal smoothing / hysteresis ----
    behaviors: Dict[str, BehaviorThresholds] = field(
        default_factory=lambda: {
            "head_tilt": BehaviorThresholds(min_active_sec=0.35, grace_period_sec=0.35),
            "head_off_center": BehaviorThresholds(min_active_sec=0.4, grace_period_sec=0.4),
            "shoulder_misalignment": BehaviorThresholds(min_active_sec=0.4, grace_period_sec=0.4),
            "slouching": BehaviorThresholds(min_active_sec=0.4, grace_period_sec=0.45),
            "leaning_forward": BehaviorThresholds(min_active_sec=0.4, grace_period_sec=0.4),
            "leaning_backward": BehaviorThresholds(min_active_sec=0.4, grace_period_sec=0.4),
            "excessive_hand_movement": BehaviorThresholds(min_active_sec=0.4, grace_period_sec=0.35),
            "hand_near_face": BehaviorThresholds(min_active_sec=0.25, grace_period_sec=0.3),
            "face_touching": BehaviorThresholds(min_active_sec=0.25, grace_period_sec=0.35),
            "hair_touching": BehaviorThresholds(min_active_sec=0.25, grace_period_sec=0.35),
            "low_camera_engagement": BehaviorThresholds(min_active_sec=0.5, grace_period_sec=0.45),
            "multiple_people": BehaviorThresholds(min_active_sec=0.0, grace_period_sec=0.6),
        }
    )

    def resolve_pose_model(self) -> Path:
        return self.pose_model_path or (self.models_dir / "pose_landmarker_lite.task")

    def resolve_face_model(self) -> Path:
        return self.face_model_path or (self.models_dir / "face_landmarker.task")

    def resolve_hand_model(self) -> Path:
        return self.hand_model_path or (self.models_dir / "hand_landmarker.task")
