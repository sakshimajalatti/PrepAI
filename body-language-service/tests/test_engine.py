"""Unit tests for PrepAI Phase 1 BodyLanguageEngine (no webcam required)."""

from __future__ import annotations

import unittest

from body_language import (
    AnalysisConfig,
    BodyLanguageEngine,
    FrameLandmarks,
    LandmarkPoint,
    MetricStatus,
)
from body_language.analyzers.geometry import (
    FACE_CHIN,
    FACE_FOREHEAD_TOP,
    FACE_LEFT_CHEEK,
    FACE_LEFT_EYE_INNER,
    FACE_LEFT_EYE_OUTER,
    FACE_LEFT_IRIS_CENTER,
    FACE_LEFT_TEMPLE,
    FACE_LOWER_LIP,
    FACE_NOSE_TIP,
    FACE_RIGHT_CHEEK,
    FACE_RIGHT_EYE_INNER,
    FACE_RIGHT_EYE_OUTER,
    FACE_RIGHT_IRIS_CENTER,
    FACE_RIGHT_TEMPLE,
    FACE_UPPER_LIP,
    HAND_INDEX_TIP,
    HAND_MIDDLE_TIP,
    HAND_PINKY_TIP,
    HAND_RING_TIP,
    HAND_THUMB_TIP,
    HAND_WRIST,
    POSE_LEFT_EAR,
    POSE_LEFT_ELBOW,
    POSE_LEFT_EYE,
    POSE_LEFT_HIP,
    POSE_LEFT_SHOULDER,
    POSE_LEFT_WRIST,
    POSE_NOSE,
    POSE_RIGHT_EAR,
    POSE_RIGHT_EYE,
    POSE_RIGHT_ELBOW,
    POSE_RIGHT_HIP,
    POSE_RIGHT_SHOULDER,
    POSE_RIGHT_WRIST,
)


def make_pose(
    *,
    nose=(0.50, 0.25, 0.0),
    l_eye=(0.47, 0.22, 0.0),
    r_eye=(0.53, 0.22, 0.0),
    l_ear=(0.44, 0.23, 0.0),
    r_ear=(0.56, 0.23, 0.0),
    l_sh=(0.35, 0.42, 0.0),
    r_sh=(0.65, 0.42, 0.0),
    l_el=(0.30, 0.62, 0.0),
    r_el=(0.70, 0.62, 0.0),
    l_wr=(0.30, 0.78, 0.0),
    r_wr=(0.70, 0.78, 0.0),
    l_hip=(0.40, 0.85, 0.0),
    r_hip=(0.60, 0.85, 0.0),
    sh_vis=0.95,
    hip_vis=0.95,
    wrist_vis=0.95,
) -> list[LandmarkPoint]:
    pts = [LandmarkPoint(0.5, 0.5, 0.0, 0.1, 0.1) for _ in range(33)]
    pts[POSE_NOSE] = LandmarkPoint(*nose, 0.98, 0.98)
    pts[POSE_LEFT_EYE] = LandmarkPoint(*l_eye, 0.98, 0.98)
    pts[POSE_RIGHT_EYE] = LandmarkPoint(*r_eye, 0.98, 0.98)
    pts[POSE_LEFT_EAR] = LandmarkPoint(*l_ear, 0.95, 0.95)
    pts[POSE_RIGHT_EAR] = LandmarkPoint(*r_ear, 0.95, 0.95)
    pts[POSE_LEFT_SHOULDER] = LandmarkPoint(*l_sh, sh_vis, sh_vis)
    pts[POSE_RIGHT_SHOULDER] = LandmarkPoint(*r_sh, sh_vis, sh_vis)
    pts[POSE_LEFT_ELBOW] = LandmarkPoint(*l_el, 0.9, 0.9)
    pts[POSE_RIGHT_ELBOW] = LandmarkPoint(*r_el, 0.9, 0.9)
    pts[POSE_LEFT_WRIST] = LandmarkPoint(*l_wr, wrist_vis, wrist_vis)
    pts[POSE_RIGHT_WRIST] = LandmarkPoint(*r_wr, wrist_vis, wrist_vis)
    pts[POSE_LEFT_HIP] = LandmarkPoint(*l_hip, hip_vis, hip_vis)
    pts[POSE_RIGHT_HIP] = LandmarkPoint(*r_hip, hip_vis, hip_vis)
    return pts


def make_face(
    *,
    nose_x=0.50,
    nose_y=0.25,
    roll_offset_y=0.0,
    iris_offset_x=0.0,
) -> list[LandmarkPoint]:
    pts = [LandmarkPoint(0.5, 0.25, 0.0, 1.0, 1.0) for _ in range(478)]
    pts[FACE_NOSE_TIP] = LandmarkPoint(nose_x, nose_y, 0.0)
    pts[FACE_FOREHEAD_TOP] = LandmarkPoint(0.50, 0.14, 0.0)
    pts[FACE_CHIN] = LandmarkPoint(0.50, 0.34, 0.0)
    pts[FACE_LEFT_CHEEK] = LandmarkPoint(0.43, 0.25, 0.0)
    pts[FACE_RIGHT_CHEEK] = LandmarkPoint(0.57, 0.25, 0.0)
    pts[FACE_LEFT_TEMPLE] = LandmarkPoint(0.43, 0.18, 0.0)
    pts[FACE_RIGHT_TEMPLE] = LandmarkPoint(0.57, 0.18, 0.0)
    pts[FACE_UPPER_LIP] = LandmarkPoint(0.50, 0.29, 0.0)
    pts[FACE_LOWER_LIP] = LandmarkPoint(0.50, 0.30, 0.0)
    pts[FACE_LEFT_EYE_OUTER] = LandmarkPoint(0.45, 0.22 - roll_offset_y, 0.0)
    pts[FACE_LEFT_EYE_INNER] = LandmarkPoint(0.48, 0.22 - roll_offset_y, 0.0)
    pts[FACE_RIGHT_EYE_INNER] = LandmarkPoint(0.52, 0.22 + roll_offset_y, 0.0)
    pts[FACE_RIGHT_EYE_OUTER] = LandmarkPoint(0.55, 0.22 + roll_offset_y, 0.0)
    # Neutral iris centered in each eye
    pts[FACE_LEFT_IRIS_CENTER] = LandmarkPoint(0.465 + iris_offset_x, 0.22, 0.0)
    pts[FACE_RIGHT_IRIS_CENTER] = LandmarkPoint(0.535 + iris_offset_x, 0.22, 0.0)
    return pts


def make_hand(wrist=(0.30, 0.78), tip=(0.30, 0.70)) -> list[LandmarkPoint]:
    pts = [LandmarkPoint(wrist[0], wrist[1], 0.0, 1.0, 1.0) for _ in range(21)]
    pts[HAND_WRIST] = LandmarkPoint(wrist[0], wrist[1], 0.0, 1.0, 1.0)
    for idx in (HAND_THUMB_TIP, HAND_INDEX_TIP, HAND_MIDDLE_TIP, HAND_RING_TIP, HAND_PINKY_TIP):
        pts[idx] = LandmarkPoint(tip[0], tip[1], 0.0, 1.0, 1.0)
    return pts


def make_frame(ts: float, pose=None, face=None, hands=None) -> FrameLandmarks:
    return FrameLandmarks(
        timestamp_sec=ts,
        frame_width=1280,
        frame_height=720,
        pose=pose,
        face=face,
        hands=hands or [],
    )


class TestBodyLanguageEngine(unittest.TestCase):
    def _new_calibrated_engine(self) -> tuple[BodyLanguageEngine, float]:
        cfg = AnalysisConfig(auto_calibrate_frames=5)
        engine = BodyLanguageEngine(config=cfg, workflow_context="mock_interview", auto_load_mediapipe=False)
        ts = 0.0
        for _ in range(6):
            engine.process_landmarks(make_frame(ts, pose=make_pose(), face=make_face()))
            ts += 0.1
        self.assertTrue(engine.baseline.calibrated)
        return engine, ts

    def test_framing_optimal_and_partial_and_empty(self):
        engine = BodyLanguageEngine(auto_load_mediapipe=False)

        # Empty frame
        empty = engine.process_landmarks(make_frame(0.0))
        self.assertEqual(empty.framing.status, "no_person")
        self.assertEqual(empty.metrics["shoulder_alignment"].status, MetricStatus.UNAVAILABLE)
        self.assertEqual(empty.metrics["head_tilt"].status, MetricStatus.UNAVAILABLE)

        # Optimal head-to-waist
        opt = engine.process_landmarks(make_frame(0.1, pose=make_pose(), face=make_face()))
        self.assertEqual(opt.framing.status, "optimal")
        self.assertTrue(opt.framing.waist_visible)

        # Partial (waist out of frame) should still analyze shoulders without error
        partial = engine.process_landmarks(
            make_frame(0.2, pose=make_pose(hip_vis=0.1), face=make_face())
        )
        self.assertEqual(partial.framing.status, "partial")
        self.assertFalse(partial.framing.waist_visible)
        self.assertEqual(partial.metrics["shoulder_alignment"].status, MetricStatus.DETECTED)

    def test_out_of_frame_shoulders_return_unavailable(self):
        engine, ts = self._new_calibrated_engine()
        res = engine.process_landmarks(
            make_frame(ts, pose=make_pose(l_sh=(0.005, 0.42, 0.0), r_sh=(0.65, 0.42, 0.0)), face=make_face())
        )
        self.assertEqual(res.metrics["shoulder_alignment"].status, MetricStatus.UNAVAILABLE)
        self.assertEqual(res.metrics["slouching"].status, MetricStatus.UNAVAILABLE)
        self.assertEqual(res.metrics["leaning"].status, MetricStatus.UNAVAILABLE)
        self.assertFalse(res.behaviors["shoulder_misalignment"].active)

    def test_shoulder_misalignment_and_temporal_hysteresis(self):
        engine, ts = self._new_calibrated_engine()

        # Single-frame glitch must NOT trigger confirmed alert
        glitch = engine.process_landmarks(
            make_frame(ts, pose=make_pose(l_sh=(0.35, 0.36, 0.0), r_sh=(0.65, 0.50, 0.0)), face=make_face())
        )
        self.assertFalse(glitch.behaviors["shoulder_misalignment"].active)

        # Sustained uneven shoulders over > min_active_sec (1.0s) MUST confirm alert
        for _ in range(25):
            ts += 0.1
            last = engine.process_landmarks(
                make_frame(ts, pose=make_pose(l_sh=(0.35, 0.35, 0.0), r_sh=(0.65, 0.52, 0.0)), face=make_face())
            )
        self.assertTrue(last.behaviors["shoulder_misalignment"].active)
        self.assertEqual(last.behaviors["shoulder_misalignment"].event_count, 1)

    def test_slouching_detection(self):
        engine, ts = self._new_calibrated_engine()
        # Drop nose/ears sharply closer to shoulder line
        for _ in range(25):
            ts += 0.1
            last = engine.process_landmarks(
                make_frame(
                    ts,
                    pose=make_pose(
                        nose=(0.50, 0.36, 0.0),
                        l_ear=(0.44, 0.35, 0.0),
                        r_ear=(0.56, 0.35, 0.0),
                        l_sh=(0.35, 0.42, 0.0),
                        r_sh=(0.65, 0.42, 0.0),
                    ),
                    face=make_face(),
                )
            )
        self.assertTrue(last.behaviors["slouching"].active)
        self.assertEqual(last.metrics["slouching"].label, "slouching")

    def test_forward_and_backward_leaning(self):
        engine, ts = self._new_calibrated_engine()

        # Forward lean: wider shoulders
        for _ in range(20):
            ts += 0.1
            fwd = engine.process_landmarks(
                make_frame(ts, pose=make_pose(l_sh=(0.25, 0.42, -0.15), r_sh=(0.75, 0.42, -0.15)), face=make_face())
            )
        self.assertEqual(fwd.metrics["leaning"].label, "leaning_forward")
        self.assertTrue(fwd.behaviors["leaning_forward"].active)

        # Backward lean: narrower shoulders
        for _ in range(25):
            ts += 0.1
            bwd = engine.process_landmarks(
                make_frame(ts, pose=make_pose(l_sh=(0.41, 0.42, 0.15), r_sh=(0.59, 0.42, 0.15)), face=make_face())
            )
        self.assertEqual(bwd.metrics["leaning"].label, "leaning_backward")
        self.assertTrue(bwd.behaviors["leaning_backward"].active)

    def test_excessive_arm_hand_movement(self):
        engine, ts = self._new_calibrated_engine()
        for i in range(25):
            ts += 0.1
            offset = 0.18 if i % 2 == 0 else -0.18
            last = engine.process_landmarks(
                make_frame(
                    ts,
                    pose=make_pose(
                        l_wr=(0.30 + offset, 0.60, 0.0),
                        r_wr=(0.70 - offset, 0.60, 0.0),
                    ),
                    face=make_face(),
                )
            )
        self.assertTrue(last.behaviors["excessive_hand_movement"].active)
        self.assertEqual(last.metrics["arm_hand_movement"].label, "excessive_movement")

    def test_repetitive_face_and_hair_touching(self):
        engine, ts = self._new_calibrated_engine()

        # Perform 3 distinct face-touch episodes separated by gaps > grace_period_sec
        for _episode in range(3):
            for _ in range(8):
                ts += 0.1
                last = engine.process_landmarks(
                    make_frame(
                        ts,
                        pose=make_pose(),
                        face=make_face(),
                        hands=[make_hand(wrist=(0.44, 0.36), tip=(0.46, 0.27))],
                    )
                )
            for _ in range(7):
                ts += 0.1
                last = engine.process_landmarks(
                    make_frame(ts, pose=make_pose(), face=make_face(), hands=[])
                )

        self.assertGreaterEqual(last.behaviors["face_touching"].event_count, 3)
        self.assertTrue(last.repetitive_face_or_hair_touch)
        summary = engine.get_summary()
        self.assertTrue(summary.repetitive_face_touch_detected)
        self.assertEqual(summary.workflow_context, "mock_interview")

        # Now verify hair touching zone (above forehead/crown)
        engine2, ts2 = self._new_calibrated_engine()
        for _ in range(10):
            ts2 += 0.1
            hair_res = engine2.process_landmarks(
                make_frame(
                    ts2,
                    pose=make_pose(),
                    face=make_face(),
                    hands=[make_hand(wrist=(0.44, 0.22), tip=(0.50, 0.10))],
                )
            )
        self.assertTrue(hair_res.behaviors["hair_touching"].active)

    def test_camera_engagement_with_iris_gaze(self):
        engine, ts = self._new_calibrated_engine()

        engaged = engine.process_landmarks(make_frame(ts, pose=make_pose(), face=make_face()))
        self.assertIsNotNone(engaged.camera_engagement_score)
        self.assertGreater(engaged.camera_engagement_score, 85.0)
        self.assertTrue(engaged.metrics["camera_engagement"].details["gaze_estimation_available"])

        # Turn head sharply away + shift iris
        for _ in range(25):
            ts += 0.1
            away = engine.process_landmarks(
                make_frame(
                    ts,
                    pose=make_pose(),
                    face=make_face(nose_x=0.56, iris_offset_x=0.015),
                )
            )
        self.assertTrue(away.behaviors["low_camera_engagement"].active)
        self.assertLess(away.camera_engagement_score, 60.0)

    def test_multiple_people_detection_alert(self):
        engine, ts = self._new_calibrated_engine()
        for _ in range(10):
            ts += 0.1
            frame = make_frame(ts, pose=make_pose(), face=make_face())
            frame.people_count = 2
            res = engine.process_landmarks(frame)

        self.assertTrue(res.behaviors["multiple_people"].active)
        self.assertIn("Multiple people detected in camera frame", res.active_alerts)


if __name__ == "__main__":
    unittest.main()
