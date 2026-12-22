"""Thread-safe session registry enabling reuse across multiple interview workflows."""

from __future__ import annotations

import threading
import time
from typing import Dict, Optional

from .config import AnalysisConfig
from .engine import BodyLanguageEngine
from .types import SessionSummary


class SessionManager:
    """Manages active BodyLanguageEngine instances keyed by session_id."""

    def __init__(self, base_config: Optional[AnalysisConfig] = None, auto_load_mediapipe: bool = True):
        self._base_config = base_config or AnalysisConfig()
        self._auto_load_mediapipe = auto_load_mediapipe
        self._lock = threading.Lock()
        self._sessions: Dict[str, BodyLanguageEngine] = {}
        self._last_access: Dict[str, float] = {}

    def create_session(
        self,
        workflow_context: str = "standalone",
        session_id: Optional[str] = None,
    ) -> BodyLanguageEngine:
        engine = BodyLanguageEngine(
            config=self._base_config,
            workflow_context=workflow_context,
            session_id=session_id,
            auto_load_mediapipe=self._auto_load_mediapipe,
        )
        with self._lock:
            self._sessions[engine.session_id] = engine
            self._last_access[engine.session_id] = time.monotonic()
        return engine

    def get_session(self, session_id: str) -> Optional[BodyLanguageEngine]:
        with self._lock:
            engine = self._sessions.get(session_id)
            if engine is not None:
                self._last_access[session_id] = time.monotonic()
            return engine

    def close_session(self, session_id: str) -> Optional[SessionSummary]:
        with self._lock:
            engine = self._sessions.pop(session_id, None)
            self._last_access.pop(session_id, None)
        if engine is None:
            return None
        summary = engine.get_summary()
        engine.close()
        return summary

    def cleanup_stale(self, max_idle_sec: float = 1800.0) -> int:
        now = time.monotonic()
        stale_ids = []
        with self._lock:
            for sid, last_ts in self._last_access.items():
                if (now - last_ts) > max_idle_sec:
                    stale_ids.append(sid)
        for sid in stale_ids:
            self.close_session(sid)
        return len(stale_ids)

    def active_count(self) -> int:
        with self._lock:
            return len(self._sessions)
