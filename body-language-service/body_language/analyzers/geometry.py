"""Safe landmark geometry, visibility, and framing helpers."""

from __future__ import annotations

import math
from typing import Iterable, List, Optional, Sequence, Tuple

from ..types import LandmarkPoint

# MediaPipe Pose landmark indices (BlazePose 33-point layout)
POSE_NOSE = 0
POSE_LEFT_EYE = 2
POSE_RIGHT_EYE = 5
POSE_LEFT_EAR = 7
POSE_RIGHT_EAR = 8
POSE_LEFT_SHOULDER = 11
POSE_RIGHT_SHOULDER = 12
POSE_LEFT_ELBOW = 13
POSE_RIGHT_ELBOW = 14
POSE_LEFT_WRIST = 15
POSE_RIGHT_WRIST = 16
POSE_LEFT_HIP = 23
POSE_RIGHT_HIP = 24

# MediaPipe FaceLandmarker key indices (468 / 478-point layout with iris)
FACE_NOSE_TIP = 1
FACE_FOREHEAD_TOP = 10
FACE_CHIN = 152
FACE_LEFT_EYE_OUTER = 33
FACE_LEFT_EYE_INNER = 133
FACE_RIGHT_EYE_INNER = 362
FACE_RIGHT_EYE_OUTER = 263
FACE_LEFT_CHEEK = 234
FACE_RIGHT_CHEEK = 454
FACE_LEFT_TEMPLE = 127
FACE_RIGHT_TEMPLE = 356
FACE_UPPER_LIP = 13
FACE_LOWER_LIP = 14
# Iris landmarks (present in FaceLandmarker v2 478-landmark model)
FACE_LEFT_IRIS_CENTER = 468
FACE_RIGHT_IRIS_CENTER = 473

# Subset of face oval / cheek / jaw / nose points for face-touch proximity
FACE_TOUCH_INDICES = (
    1,    # nose tip
    10,   # forehead
    13,   # upper lip
    14,   # lower lip
    152,  # chin
    234,  # left cheek
    454,  # right cheek
    61,   # left mouth corner
    291,  # right mouth corner
    50,   # left mid-cheek
    280,  # right mid-cheek
    172,  # left jaw
    397,  # right jaw
)

# MediaPipe HandLandmarker key indices (21-point layout)
HAND_WRIST = 0
HAND_THUMB_TIP = 4
HAND_INDEX_TIP = 8
HAND_MIDDLE_TIP = 12
HAND_RING_TIP = 16
HAND_PINKY_TIP = 20
HAND_FINGERTIP_INDICES = (
    HAND_THUMB_TIP,
    HAND_INDEX_TIP,
    HAND_MIDDLE_TIP,
    HAND_RING_TIP,
    HAND_PINKY_TIP,
)


def is_landmark_reliable(
    lm: Optional[LandmarkPoint],
    min_visibility: float = 0.5,
    min_presence: float = 0.5,
    edge_margin: float = 0.02,
    require_in_frame: bool = True,
) -> bool:
    """Return True only when a landmark has sufficient confidence and is not clipped."""
    if lm is None:
        return False
    if lm.visibility < min_visibility or lm.presence < min_presence:
        return False
    if require_in_frame:
        if not (edge_margin <= lm.x <= 1.0 - edge_margin):
            return False
        if not (edge_margin <= lm.y <= 1.0 - edge_margin):
            return False
    return True


def get_landmark(
    landmarks: Optional[Sequence[LandmarkPoint]],
    index: int,
    min_visibility: float = 0.5,
    min_presence: float = 0.5,
    edge_margin: float = 0.02,
    require_in_frame: bool = True,
) -> Optional[LandmarkPoint]:
    if not landmarks or index < 0 or index >= len(landmarks):
        return None
    lm = landmarks[index]
    if not is_landmark_reliable(
        lm,
        min_visibility=min_visibility,
        min_presence=min_presence,
        edge_margin=edge_margin,
        require_in_frame=require_in_frame,
    ):
        return None
    return lm


def dist_2d(
    a: LandmarkPoint,
    b: LandmarkPoint,
    aspect_ratio: float = 1.0,
) -> float:
    """Euclidean 2D distance in normalized coordinates (aspect-ratio corrected)."""
    dx = (a.x - b.x) * aspect_ratio
    dy = a.y - b.y
    return math.hypot(dx, dy)


def midpoint(a: LandmarkPoint, b: LandmarkPoint) -> LandmarkPoint:
    return LandmarkPoint(
        x=(a.x + b.x) * 0.5,
        y=(a.y + b.y) * 0.5,
        z=(a.z + b.z) * 0.5,
        visibility=min(a.visibility, b.visibility),
        presence=min(a.presence, b.presence),
    )


def line_tilt_angle_deg(
    left: LandmarkPoint,
    right: LandmarkPoint,
    aspect_ratio: float = 1.0,
) -> float:
    """Angle in degrees between the line (left -> right) and horizontal axis.

    Note: In mirrored webcam space left/right x order may be inverted, so we
    normalize dx to be positive to measure deviation from horizontal cleanly.
    """
    dx = (right.x - left.x) * aspect_ratio
    dy = right.y - left.y
    if dx < 0:
        dx = -dx
        dy = -dy
    return math.degrees(math.atan2(dy, max(abs(dx), 1e-6)))


def rotation_matrix_to_euler_deg(matrix: Sequence[Sequence[float]]) -> Tuple[float, float, float]:
    """Extract approximate (pitch, yaw, roll) in degrees from a 4x4 transformation matrix."""
    r00, r01, r02 = matrix[0][0], matrix[0][1], matrix[0][2]
    r10, r11, r12 = matrix[1][0], matrix[1][1], matrix[1][2]
    r20, r21, r22 = matrix[2][0], matrix[2][1], matrix[2][2]

    sy = math.sqrt(r00 * r00 + r10 * r10)
    singular = sy < 1e-6

    if not singular:
        pitch = math.atan2(r21, r22)
        yaw = math.atan2(-r20, sy)
        roll = math.atan2(r10, r00)
    else:
        pitch = math.atan2(-r12, r11)
        yaw = math.atan2(-r20, sy)
        roll = 0.0

    return (
        math.degrees(pitch),
        math.degrees(yaw),
        math.degrees(roll),
    )


def bbox_of_landmarks(points: Iterable[LandmarkPoint]) -> Optional[Tuple[float, float, float, float]]:
    """Return (min_x, min_y, max_x, max_y) for a non-empty set of landmarks."""
    pts = list(points)
    if not pts:
        return None
    xs = [p.x for p in pts]
    ys = [p.y for p in pts]
    return (min(xs), min(ys), max(xs), max(ys))


def point_to_face_oval_distance(
    pt: LandmarkPoint,
    face_landmarks: Sequence[LandmarkPoint],
    aspect_ratio: float = 1.0,
) -> float:
    """Minimum aspect-ratio-corrected distance from `pt` to key face landmarks."""
    best = float("inf")
    for idx in FACE_TOUCH_INDICES:
        if idx < len(face_landmarks):
            d = dist_2d(pt, face_landmarks[idx], aspect_ratio=aspect_ratio)
            if d < best:
                best = d
    return best
