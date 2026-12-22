"""Download official MediaPipe Tasks Vision `.task` model bundles for Phase 1.

Usage:
    python download_models.py
"""

from __future__ import annotations

import sys
import urllib.request
from pathlib import Path

MODELS_DIR = Path(__file__).resolve().parent / "models"

MODELS = {
    "pose_landmarker_lite.task": (
        "https://storage.googleapis.com/mediapipe-models/pose_landmarker/"
        "pose_landmarker_lite/float16/latest/pose_landmarker_lite.task"
    ),
    "face_landmarker.task": (
        "https://storage.googleapis.com/mediapipe-models/face_landmarker/"
        "face_landmarker/float16/latest/face_landmarker.task"
    ),
    "hand_landmarker.task": (
        "https://storage.googleapis.com/mediapipe-models/hand_landmarker/"
        "hand_landmarker/float16/latest/hand_landmarker.task"
    ),
}


def download_all(target_dir: Path = MODELS_DIR) -> int:
    target_dir.mkdir(parents=True, exist_ok=True)
    failures = 0

    for filename, url in MODELS.items():
        dest = target_dir / filename
        if dest.is_file() and dest.stat().st_size > 100_000:
            print(f"[skip] {filename} already exists ({dest.stat().st_size / 1_048_576:.1f} MB)")
            continue
        print(f"[download] {filename} ...")
        try:
            urllib.request.urlretrieve(url, dest)
            print(f"[ok] saved {dest} ({dest.stat().st_size / 1_048_576:.1f} MB)")
        except Exception as exc:
            print(f"[error] failed to download {filename}: {exc}", file=sys.stderr)
            failures += 1

    return failures


if __name__ == "__main__":
    raise SystemExit(download_all())
