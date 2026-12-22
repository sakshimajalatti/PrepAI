# PrepAI – Body Language & Posture Analysis Engine (Phase 1)

Modular MediaPipe + OpenCV upper-body analysis engine designed for PrepAI interview workflows without disrupting existing React, Express, MongoDB, or AI features.

## Three-Phase Roadmap

1. **Phase 1 – MediaPipe Body Language Detection (Implemented here)**
   - Upper-body (head to waist) detection using MediaPipe Tasks Vision API (`PoseLandmarker`, `FaceLandmarker`, `HandLandmarker`) + OpenCV.
   - Detects:
     - Head tilt (roll/pitch/yaw) and frame positioning
     - Shoulder alignment and slouching (calibrated to student's neutral posture)
     - Forward and backward leaning (with graceful waist-optional fallback)
     - Excessive arm and hand movements (velocity normalized to shoulder width)
     - Hand movements near the face
     - Face touching and hair touching (with repetitive episode detection over rolling windows)
     - Approximate camera engagement (head orientation + iris gaze estimation when available)
   - Multi-frame temporal hysteresis (`TemporalBehaviorTracker`) tracks event counts, durations, percentages, and events/min while filtering single-frame noise and handling out-of-frame/occluded landmarks safely.
   - Reusable across workflows via `BodyLanguageEngine` and FastAPI REST/WebSocket endpoints (`server.py`).

2. **Phase 2 – Live Frontend & Express Integration (Next)**
   - Webcam capture component in `PrepAI/Client` wired to `MockInterview` (`/ai-mock-interview/:interviewId`) and `ResumePrep` practice flows.
   - Express proxy routes under `/api/v1/body-language/*` and optional session persistence on `MockInterview` documents.

3. **Phase 3 – AI Feedback Fusion & Coaching Reports (Future)**
   - Merge session body-language summaries into Groq AI interview feedback prompts, scorecards, and progress analytics.

## Setup (Phase 1)

This environment already has Python 3.13, `mediapipe`, `opencv-python`, `numpy`, `fastapi`, and `uvicorn`.

### 1. Download MediaPipe `.task` models

```bash
cd PrepAI/body-language-service
python download_models.py
```

This downloads:
- `models/pose_landmarker_lite.task`
- `models/face_landmarker.task`
- `models/hand_landmarker.task`

### 2. Run the live webcam analyzer

```bash
python run_webcam.py --workflow standalone
```

Controls:
- Sit facing the camera with your **head to waist** visible (waist optional — falls back gracefully if cropped).
- Hold upright briefly to complete auto-calibration.
- Press `C` to recalibrate your neutral posture.
- Press `Q` (or `Esc`) to quit and print the JSON session summary.

### 3. Run as a reusable microservice (FastAPI)

```bash
uvicorn server:app --host 127.0.0.1 --port 8100 --reload
```

Endpoints:
- `GET /health`
- `POST /sessions` (`{ "workflow_context": "mock_interview" }`)
- `POST /sessions/{session_id}/calibrate`
- `POST /sessions/{session_id}/analyze-frame` (`{ "image_base64": "...", "timestamp_sec": 1.2 }`)
- `POST /sessions/{session_id}/analyze-upload` (multipart `file`)
- `GET /sessions/{session_id}/summary`
- `DELETE /sessions/{session_id}`
- `WS /ws/sessions/{session_id}`

### 4. Run unit tests

```bash
python -m unittest discover -s tests -v
```

## Module Layout

```
body_language/
├── config.py           # Thresholds, EMA alphas, temporal windows
├── types.py            # Dataclasses: FrameLandmarks, MetricResult, FrameAnalysis, SessionSummary
├── smoothing.py        # EMASmoother + TemporalBehaviorTracker (hysteresis, frequency, duration)
├── landmarkers.py      # MediaPipe 1.x Tasks Vision wrapper with graceful model fallback
├── analyzers/
│   ├── geometry.py     # Aspect-ratio-aware math, visibility/edge checks
│   ├── head_pose.py    # Head tilt (roll/pitch/yaw) & framing position
│   ├── posture.py      # Shoulder alignment, slouching, forward/backward leaning
│   ├── hands.py        # Arm/hand movement energy, near-face, face/hair touching
│   └── engagement.py   # Camera engagement (head pose + iris gaze)
├── engine.py           # BodyLanguageEngine orchestrator
├── visualizer.py       # OpenCV HUD overlay
└── session_manager.py  # Thread-safe multi-session registry
```
