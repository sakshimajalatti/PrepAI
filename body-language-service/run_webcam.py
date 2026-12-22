"""Interactive OpenCV webcam runner for PrepAI Phase 1 Body Language Detection.

Usage:
    python run_webcam.py [--camera 0] [--workflow standalone]
"""

from __future__ import annotations

import argparse
import json
import sys
import time

import cv2

from body_language import AnalysisConfig, BodyLanguageEngine
from body_language.visualizer import draw_overlay


def main() -> int:
    parser = argparse.ArgumentParser(description="PrepAI Phase 1 Webcam Body Language Analyzer")
    parser.add_argument("--camera", type=int, default=0, help="Webcam device index (default: 0)")
    parser.add_argument(
        "--workflow",
        type=str,
        default="standalone",
        help="Workflow label (e.g. mock_interview, resume_prep, standalone)",
    )
    parser.add_argument("--mirror", action="store_true", default=True, help="Flip frame horizontally")
    parser.add_argument("--no-mirror", dest="mirror", action="store_false", help="Disable horizontal flip")
    args = parser.parse_args()

    config = AnalysisConfig()
    engine = BodyLanguageEngine(config=config, workflow_context=args.workflow)

    if not engine.landmarkers or not engine.landmarkers.has_any_model:
        print(
            "\nNo MediaPipe .task models were loaded.\n"
            "Run `python download_models.py` first to download pose, face, and hand models.\n",
            file=sys.stderr,
        )
        engine.close()
        return 1

    cap = cv2.VideoCapture(args.camera)
    if not cap.isOpened():
        print(f"Could not open webcam index {args.camera}.", file=sys.stderr)
        engine.close()
        return 1

    print(f"Starting body-language analysis (workflow={args.workflow})...")
    print("Loaded models:", engine.landmarkers.loaded_models)
    print("Sit facing the camera (head to waist visible). Press [C] to recalibrate, [Q] to quit.")

    start = time.monotonic()
    try:
        while True:
            ok, frame = cap.read()
            if not ok:
                break

            if args.mirror:
                frame = cv2.flip(frame, 1)

            ts = time.monotonic() - start
            analysis, landmarks = engine.process_frame(frame, timestamp_sec=ts)
            rendered = draw_overlay(frame, landmarks, analysis, config.min_landmark_visibility)

            cv2.imshow("PrepAI - Body Language Monitor (Phase 1)", rendered)
            key = cv2.waitKey(1) & 0xFF
            if key == ord("q") or key == 27:
                break
            if key == ord("c"):
                engine.request_calibration()
                print("Recalibration requested — hold a neutral upright posture.")
    finally:
        cap.release()
        cv2.destroyAllWindows()
        summary = engine.get_summary()
        engine.close()

    print("\n=== Session Summary ===")
    print(json.dumps(summary.to_dict(), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
