"""MediaPipe Tasks Vision (1.x) wrapper for Pose, Face Mesh, and Hands."""

from __future__ import annotations

import logging
from pathlib import Path
from typing import Dict, List, Optional

import cv2
import numpy as np

from .config import AnalysisConfig
from .types import FrameLandmarks, LandmarkPoint

logger = logging.getLogger(__name__)


class MediaPipeLandmarkerBundle:
    """Manages MediaPipe PoseLandmarker, FaceLandmarker, and HandLandmarker.

    Uses the modern `mediapipe.tasks.vision` API (compatible with mediapipe >= 0.10 / 1.x).
    Each landmarker loads independently so missing optional model bundles degrade
    gracefully instead of crashing the engine.
    """

    def __init__(self, config: AnalysisConfig):
        self.config = config
        self._pose = None
        self._face = None
        self._hand = None
        self._mp = None
        self._last_timestamp_ms = -1
        self.loaded_models: Dict[str, bool] = {
            "pose": False,
            "face": False,
            "hand": False,
        }
        self._initialize()

    def _initialize(self) -> None:
        try:
            import mediapipe as mp
            from mediapipe.tasks import python as mp_python
            from mediapipe.tasks.python import vision as mp_vision
        except ImportError as exc:
            logger.error("MediaPipe is not installed: %s", exc)
            return

        self._mp = mp

        pose_path = Path(self.config.resolve_pose_model())
        if pose_path.is_file():
            try:
                options = mp_vision.PoseLandmarkerOptions(
                    base_options=mp_python.BaseOptions(model_asset_buffer=pose_path.read_bytes()),
                    running_mode=mp_vision.RunningMode.VIDEO,
                    num_poses=2,
                    min_pose_detection_confidence=self.config.min_pose_detection_confidence,
                    min_pose_presence_confidence=self.config.min_pose_presence_confidence,
                    min_tracking_confidence=self.config.min_pose_tracking_confidence,
                )
                self._pose = mp_vision.PoseLandmarker.create_from_options(options)
                self.loaded_models["pose"] = True
                logger.info("Loaded PoseLandmarker from %s", pose_path)
            except Exception as exc:
                logger.warning("Failed to load PoseLandmarker (%s): %s", pose_path, exc)
        else:
            logger.warning("Pose model not found at %s (run download_models.py)", pose_path)

        face_path = Path(self.config.resolve_face_model())
        if face_path.is_file():
            try:
                options = mp_vision.FaceLandmarkerOptions(
                    base_options=mp_python.BaseOptions(model_asset_buffer=face_path.read_bytes()),
                    running_mode=mp_vision.RunningMode.VIDEO,
                    num_faces=4,
                    min_face_detection_confidence=self.config.min_face_detection_confidence,
                    min_face_presence_confidence=self.config.min_face_presence_confidence,
                    min_tracking_confidence=self.config.min_face_tracking_confidence,
                    output_facial_transformation_matrixes=True,
                )
                self._face = mp_vision.FaceLandmarker.create_from_options(options)
                self.loaded_models["face"] = True
                logger.info("Loaded FaceLandmarker from %s", face_path)
            except Exception as exc:
                logger.warning("Failed to load FaceLandmarker (%s): %s", face_path, exc)
        else:
            logger.warning("Face model not found at %s (run download_models.py)", face_path)

        hand_path = Path(self.config.resolve_hand_model())
        if hand_path.is_file():
            try:
                options = mp_vision.HandLandmarkerOptions(
                    base_options=mp_python.BaseOptions(model_asset_buffer=hand_path.read_bytes()),
                    running_mode=mp_vision.RunningMode.VIDEO,
                    num_hands=self.config.max_num_hands,
                    min_hand_detection_confidence=self.config.min_hand_detection_confidence,
                    min_hand_presence_confidence=self.config.min_hand_presence_confidence,
                    min_tracking_confidence=self.config.min_hand_tracking_confidence,
                )
                self._hand = mp_vision.HandLandmarker.create_from_options(options)
                self.loaded_models["hand"] = True
                logger.info("Loaded HandLandmarker from %s", hand_path)
            except Exception as exc:
                logger.warning("Failed to load HandLandmarker (%s): %s", hand_path, exc)
        else:
            logger.warning("Hand model not found at %s (run download_models.py)", hand_path)

    @property
    def has_any_model(self) -> bool:
        return any(self.loaded_models.values())

    def detect(self, bgr_frame: np.ndarray, timestamp_sec: float) -> FrameLandmarks:
        """Run all loaded MediaPipe landmarkers on a BGR OpenCV frame."""
        height, width = bgr_frame.shape[:2]
        result = FrameLandmarks(
            timestamp_sec=timestamp_sec,
            frame_width=width,
            frame_height=height,
        )
        if not self.has_any_model or self._mp is None:
            return result

        # MediaPipe VIDEO mode requires strictly increasing integer millisecond timestamps.
        ts_ms = int(round(timestamp_sec * 1000.0))
        if ts_ms <= self._last_timestamp_ms:
            ts_ms = self._last_timestamp_ms + 1
        self._last_timestamp_ms = ts_ms

        rgb = cv2.cvtColor(bgr_frame, cv2.COLOR_BGR2RGB)
        mp_image = self._mp.Image(image_format=self._mp.ImageFormat.SRGB, data=rgb)

        pose_count = 0
        face_count = 0

        if self._pose is not None:
            pose_res = self._pose.detect_for_video(mp_image, ts_ms)
            if pose_res.pose_landmarks:
                pose_count = len(pose_res.pose_landmarks)
                result.pose = [
                    LandmarkPoint(
                        x=float(lm.x),
                        y=float(lm.y),
                        z=float(lm.z),
                        visibility=float(getattr(lm, "visibility", 1.0) or 0.0),
                        presence=float(getattr(lm, "presence", 1.0) or 0.0),
                    )
                    for lm in pose_res.pose_landmarks[0]
                ]

        if self._face is not None:
            face_res = self._face.detect_for_video(mp_image, ts_ms)
            if face_res.face_landmarks:
                face_count = len(face_res.face_landmarks)
                result.face = [
                    LandmarkPoint(
                        x=float(lm.x),
                        y=float(lm.y),
                        z=float(lm.z),
                        visibility=float(getattr(lm, "visibility", 1.0) or 1.0),
                        presence=float(getattr(lm, "presence", 1.0) or 1.0),
                    )
                    for lm in face_res.face_landmarks[0]
                ]
            if (
                getattr(face_res, "facial_transformation_matrixes", None)
                and len(face_res.facial_transformation_matrixes) > 0
            ):
                mat = face_res.facial_transformation_matrixes[0]
                result.facial_transformation_matrix = [
                    [float(val) for val in row] for row in mat
                ]

        if self._hand is not None:
            hand_res = self._hand.detect_for_video(mp_image, ts_ms)
            if hand_res.hand_landmarks:
                hands: List[List[LandmarkPoint]] = []
                for hand_lms in hand_res.hand_landmarks:
                    hands.append(
                        [
                            LandmarkPoint(
                                x=float(lm.x),
                                y=float(lm.y),
                                z=float(lm.z),
                                visibility=float(getattr(lm, "visibility", 1.0) or 1.0),
                                presence=float(getattr(lm, "presence", 1.0) or 1.0),
                            )
                            for lm in hand_lms
                        ]
                    )
                result.hands = hands

        result.people_count = max(pose_count, face_count)
        return result

    def close(self) -> None:
        for attr in ("_pose", "_face", "_hand"):
            obj = getattr(self, attr, None)
            if obj is not None:
                try:
                    obj.close()
                except Exception:
                    pass
                setattr(self, attr, None)
        self.loaded_models = {"pose": False, "face": False, "hand": False}
