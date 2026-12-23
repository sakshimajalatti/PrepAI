"""FastAPI microservice exposing the modular BodyLanguageEngine (REST + WebSocket).

Designed for clean Phase 2 integration into PrepAI's Express backend and React UI
(AI Mock Interview, Resume Prep, and future interview workflows).

Run locally:
    uvicorn server:app --host 127.0.0.1 --port 8100 --reload
"""

from __future__ import annotations

import base64
import json
import time
from typing import Optional

import cv2
import numpy as np
from fastapi import FastAPI, File, Form, HTTPException, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from body_language.config import DEFAULT_MODELS_DIR
from body_language.session_manager import SessionManager

app = FastAPI(
    title="PrepAI Body Language Analysis Service",
    version="1.0.0",
    description="Phase 1 MediaPipe upper-body detection engine (head to waist).",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:8080",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

manager = SessionManager(auto_load_mediapipe=True)


class CreateSessionRequest(BaseModel):
    workflow_context: str = Field(
        default="mock_interview",
        description="Caller workflow (e.g. mock_interview, resume_prep, standalone).",
    )
    session_id: Optional[str] = None


class AnalyzeFrameBase64Request(BaseModel):
    image_base64: str = Field(..., description="Base64-encoded JPEG/PNG image frame (with or without data URL prefix).")
    timestamp_sec: Optional[float] = None


def _decode_image_bytes(data: bytes) -> np.ndarray:
    arr = np.frombuffer(data, dtype=np.uint8)
    frame = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if frame is None:
        raise ValueError("Invalid or unsupported image frame bytes.")
    return frame


def _decode_base64_image(b64_str: str) -> np.ndarray:
    payload = b64_str.split(",", 1)[1] if "," in b64_str else b64_str
    raw = base64.b64decode(payload)
    return _decode_image_bytes(raw)


@app.get("/health")
def health():
    models_present = {
        "pose": (DEFAULT_MODELS_DIR / "pose_landmarker_lite.task").is_file(),
        "face": (DEFAULT_MODELS_DIR / "face_landmarker.task").is_file(),
        "hand": (DEFAULT_MODELS_DIR / "hand_landmarker.task").is_file(),
    }
    return {
        "status": "ok",
        "service": "prepai-body-language-service",
        "phase": 1,
        "active_sessions": manager.active_count(),
        "models_present": models_present,
    }


@app.post("/sessions")
def create_session(req: CreateSessionRequest):
    engine = manager.create_session(
        workflow_context=req.workflow_context,
        session_id=req.session_id,
    )
    loaded = engine.landmarkers.loaded_models if engine.landmarkers else {}
    return {
        "session_id": engine.session_id,
        "workflow_context": engine.workflow_context,
        "loaded_models": loaded,
    }


@app.post("/sessions/{session_id}/calibrate")
def request_calibration(session_id: str):
    engine = manager.get_session(session_id)
    if not engine:
        raise HTTPException(status_code=404, detail="Session not found.")
    engine.request_calibration()
    return {"session_id": session_id, "status": "calibration_requested"}


@app.post("/sessions/{session_id}/analyze-frame")
def analyze_frame_json(session_id: str, req: AnalyzeFrameBase64Request):
    engine = manager.get_session(session_id)
    if not engine:
        raise HTTPException(status_code=404, detail="Session not found.")
    try:
        frame = _decode_base64_image(req.image_base64)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Failed to decode frame: {exc}") from exc

    ts = req.timestamp_sec if req.timestamp_sec is not None else time.monotonic()
    analysis, _ = engine.process_frame(frame, timestamp_sec=ts)
    return analysis.to_dict()


@app.post("/sessions/{session_id}/analyze-upload")
async def analyze_frame_upload(
    session_id: str,
    file: UploadFile = File(...),
    timestamp_sec: Optional[float] = Form(default=None),
):
    engine = manager.get_session(session_id)
    if not engine:
        raise HTTPException(status_code=404, detail="Session not found.")
    data = await file.read()
    try:
        frame = _decode_image_bytes(data)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Failed to decode uploaded image: {exc}") from exc

    ts = timestamp_sec if timestamp_sec is not None else time.monotonic()
    analysis, _ = engine.process_frame(frame, timestamp_sec=ts)
    return analysis.to_dict()


@app.get("/sessions/{session_id}/summary")
def get_session_summary(session_id: str):
    engine = manager.get_session(session_id)
    if not engine:
        raise HTTPException(status_code=404, detail="Session not found.")
    return engine.get_summary().to_dict()


@app.delete("/sessions/{session_id}")
def close_session(session_id: str):
    summary = manager.close_session(session_id)
    if not summary:
        raise HTTPException(status_code=404, detail="Session not found.")
    return {"closed": True, "summary": summary.to_dict()}


@app.websocket("/ws/sessions/{session_id}")
async def ws_analyze_session(websocket: WebSocket, session_id: str):
    engine = manager.get_session(session_id)
    if not engine:
        await websocket.close(code=4404, reason="Session not found")
        return

    await websocket.accept()
    start = time.monotonic()
    try:
        while True:
            raw_msg = await websocket.receive_text()
            payload = json.loads(raw_msg)
            msg_type = payload.get("type", "frame")

            if msg_type == "calibrate":
                engine.request_calibration()
                await websocket.send_json({"type": "calibrated", "status": "requested"})
                continue

            if msg_type == "summary":
                await websocket.send_json({"type": "summary", "data": engine.get_summary().to_dict()})
                continue

            image_b64 = payload.get("image_base64")
            if not image_b64:
                await websocket.send_json({"type": "error", "message": "Missing image_base64 field."})
                continue

            try:
                frame = _decode_base64_image(image_b64)
            except Exception as exc:
                await websocket.send_json({"type": "error", "message": f"Invalid image: {exc}"})
                continue

            ts = payload.get("timestamp_sec")
            if ts is None:
                ts = time.monotonic() - start
            analysis, _ = engine.process_frame(frame, timestamp_sec=float(ts))
            await websocket.send_json({"type": "analysis", "data": analysis.to_dict()})
    except WebSocketDisconnect:
        pass
