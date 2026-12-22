"""OpenCV visual overlay renderer for Phase 1 webcam testing and debugging."""

from __future__ import annotations

import cv2
import numpy as np

from .analyzers.geometry import (
    POSE_LEFT_ELBOW,
    POSE_LEFT_HIP,
    POSE_LEFT_SHOULDER,
    POSE_LEFT_WRIST,
    POSE_RIGHT_ELBOW,
    POSE_RIGHT_HIP,
    POSE_RIGHT_SHOULDER,
    POSE_RIGHT_WRIST,
)
from .types import FrameAnalysis, FrameLandmarks

_UPPER_BODY_CONNECTIONS = [
    (POSE_LEFT_SHOULDER, POSE_RIGHT_SHOULDER),
    (POSE_LEFT_SHOULDER, POSE_LEFT_ELBOW),
    (POSE_LEFT_ELBOW, POSE_LEFT_WRIST),
    (POSE_RIGHT_SHOULDER, POSE_RIGHT_ELBOW),
    (POSE_RIGHT_ELBOW, POSE_RIGHT_WRIST),
    (POSE_LEFT_SHOULDER, POSE_LEFT_HIP),
    (POSE_RIGHT_SHOULDER, POSE_RIGHT_HIP),
    (POSE_LEFT_HIP, POSE_RIGHT_HIP),
]

_HAND_CONNECTIONS = [
    (0, 1), (1, 2), (2, 3), (3, 4),
    (0, 5), (5, 6), (6, 7), (7, 8),
    (5, 9), (9, 10), (10, 11), (11, 12),
    (9, 13), (13, 14), (14, 15), (15, 16),
    (13, 17), (17, 18), (18, 19), (19, 20), (0, 17),
]


def draw_overlay(
    frame: np.ndarray,
    landmarks: FrameLandmarks,
    analysis: FrameAnalysis,
    min_visibility: float = 0.5,
) -> np.ndarray:
    """Draw upper-body skeleton, hands, framing banner, engagement score, and alerts."""
    out = frame.copy()
    h, w = out.shape[:2]

    # Upper-body pose skeleton
    if landmarks.pose:
        pts = landmarks.pose
        for a, b in _UPPER_BODY_CONNECTIONS:
            if a < len(pts) and b < len(pts):
                pa, pb = pts[a], pts[b]
                if pa.visibility >= min_visibility and pb.visibility >= min_visibility:
                    cv2.line(
                        out,
                        (int(pa.x * w), int(pa.y * h)),
                        (int(pb.x * w), int(pb.y * h)),
                        (80, 210, 120),
                        2,
                        cv2.LINE_AA,
                    )
        for idx in (
            POSE_LEFT_SHOULDER, POSE_RIGHT_SHOULDER,
            POSE_LEFT_ELBOW, POSE_RIGHT_ELBOW,
            POSE_LEFT_WRIST, POSE_RIGHT_WRIST,
            POSE_LEFT_HIP, POSE_RIGHT_HIP,
        ):
            if idx < len(pts) and pts[idx].visibility >= min_visibility:
                cv2.circle(
                    out,
                    (int(pts[idx].x * w), int(pts[idx].y * h)),
                    4,
                    (255, 255, 255),
                    -1,
                    cv2.LINE_AA,
                )

    # Hands skeleton
    for hand in landmarks.hands:
        for a, b in _HAND_CONNECTIONS:
            if a < len(hand) and b < len(hand):
                cv2.line(
                    out,
                    (int(hand[a].x * w), int(hand[a].y * h)),
                    (int(hand[b].x * w), int(hand[b].y * h)),
                    (255, 190, 60),
                    1,
                    cv2.LINE_AA,
                )
        for tip_idx in (4, 8, 12, 16, 20):
            if tip_idx < len(hand):
                cv2.circle(
                    out,
                    (int(hand[tip_idx].x * w), int(hand[tip_idx].y * h)),
                    3,
                    (0, 200, 255),
                    -1,
                    cv2.LINE_AA,
                )

    # Semi-transparent top status panel
    overlay = out.copy()
    cv2.rectangle(overlay, (10, 10), (min(w - 10, 440), 128), (18, 22, 30), -1)
    cv2.addWeighted(overlay, 0.72, out, 0.28, 0, out)

    framing_color = {
        "optimal": (90, 230, 130),
        "partial": (80, 210, 255),
        "too_close": (60, 165, 255),
        "too_far": (60, 165, 255),
        "no_person": (80, 80, 255),
    }.get(analysis.framing.status, (220, 220, 220))

    cv2.putText(
        out,
        f"Framing: {analysis.framing.status.upper()} | {analysis.framing.guidance[:44]}",
        (22, 34),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.48,
        framing_color,
        1,
        cv2.LINE_AA,
    )

    calib_text = (
        "Posture baseline: CALIBRATED"
        if analysis.calibrated
        else f"Calibrating neutral posture... {int(analysis.calibration_progress * 100)}%"
    )
    cv2.putText(
        out,
        calib_text,
        (22, 58),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.48,
        (120, 235, 160) if analysis.calibrated else (100, 215, 255),
        1,
        cv2.LINE_AA,
    )

    eng_text = (
        f"Camera Engagement: {analysis.camera_engagement_score:.0f}/100"
        if analysis.camera_engagement_score is not None
        else "Camera Engagement: N/A"
    )
    cv2.putText(
        out,
        eng_text,
        (22, 82),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.52,
        (240, 240, 245),
        1,
        cv2.LINE_AA,
    )

    cv2.putText(
        out,
        "Keys: [C] Recalibrate   [Q] Quit & print summary",
        (22, 110),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.44,
        (180, 190, 205),
        1,
        cv2.LINE_AA,
    )

    # Active behavior alerts at bottom-left
    if analysis.active_alerts:
        y = h - 22 - (len(analysis.active_alerts) - 1) * 26
        for alert in analysis.active_alerts:
            cv2.rectangle(out, (10, y - 18), (min(w - 10, 420), y + 6), (25, 35, 165), -1)
            cv2.putText(
                out,
                f"! {alert}",
                (18, y - 2),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.50,
                (255, 255, 255),
                1,
                cv2.LINE_AA,
            )
            y += 26

    return out
