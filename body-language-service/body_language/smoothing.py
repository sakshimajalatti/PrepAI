"""Signal smoothing (EMA) and multi-frame temporal behavior tracking."""

from __future__ import annotations

from collections import deque
from dataclasses import dataclass, field
from typing import Deque, Dict, Optional

from .config import BehaviorThresholds
from .types import BehaviorEventStats


class EMASmoother:
    """Exponential moving average smoother for continuous angle/ratio signals."""

    def __init__(self, alpha: float = 0.35):
        self.alpha = max(0.01, min(1.0, alpha))
        self._value: Optional[float] = None

    @property
    def value(self) -> Optional[float]:
        return self._value

    def update(self, sample: Optional[float]) -> Optional[float]:
        if sample is None:
            return self._value
        if self._value is None:
            self._value = float(sample)
        else:
            self._value = self.alpha * float(sample) + (1.0 - self.alpha) * self._value
        return self._value

    def reset(self) -> None:
        self._value = None


@dataclass
class _BehaviorState:
    """Internal state machine for a single debounced behavior."""

    name: str
    thresholds: BehaviorThresholds
    # Pending candidate start timestamp (before meeting min_active_sec)
    pending_since: Optional[float] = None
    # Confirmed active state
    is_active: bool = False
    active_since: Optional[float] = None
    last_true_at: Optional[float] = None
    # Cumulative stats
    event_count: int = 0
    total_duration_sec: float = 0.0
    observed_duration_sec: float = 0.0
    last_update_ts: Optional[float] = None
    # Rolling window of confirmed event start timestamps
    event_timestamps: Deque[float] = field(default_factory=deque)


class TemporalBehaviorTracker:
    """Tracks behavior frequency and duration across frames with hysteresis.

    - Ignores brief single-frame glitches (requires `min_active_sec` before confirming).
    - Bridges brief occlusions/flicker (`grace_period_sec`) without double-counting.
    - Tracks `observed_duration_sec` separately so unavailable frames do not skew stats.
    """

    def __init__(self, behavior_thresholds: Dict[str, BehaviorThresholds]):
        self._states: Dict[str, _BehaviorState] = {
            name: _BehaviorState(name=name, thresholds=cfg)
            for name, cfg in behavior_thresholds.items()
        }

    def update(
        self,
        behavior: str,
        timestamp_sec: float,
        available: bool,
        raw_detected: bool,
    ) -> BehaviorEventStats:
        if behavior not in self._states:
            self._states[behavior] = _BehaviorState(
                name=behavior, thresholds=BehaviorThresholds()
            )
        state = self._states[behavior]
        cfg = state.thresholds

        dt = 0.0
        if state.last_update_ts is not None and timestamp_sec >= state.last_update_ts:
            # Cap dt to prevent giant jumps if a stream pauses/resumes.
            dt = min(timestamp_sec - state.last_update_ts, 1.0)
        state.last_update_ts = timestamp_sec

        # Prune rolling window
        cutoff = timestamp_sec - cfg.rolling_window_sec
        while state.event_timestamps and state.event_timestamps[0] < cutoff:
            state.event_timestamps.popleft()

        if available:
            state.observed_duration_sec += dt
            if raw_detected:
                state.last_true_at = timestamp_sec
                if state.is_active:
                    state.total_duration_sec += dt
                else:
                    if state.pending_since is None:
                        state.pending_since = timestamp_sec
                    if (timestamp_sec - state.pending_since) >= cfg.min_active_sec:
                        # Confirm new behavior episode
                        state.is_active = True
                        state.active_since = state.pending_since
                        state.event_count += 1
                        state.event_timestamps.append(timestamp_sec)
                        # Credit elapsed pending time on confirmation
                        state.total_duration_sec += max(
                            dt, timestamp_sec - state.pending_since
                        )
            else:
                state.pending_since = None
                if state.is_active:
                    if (
                        state.last_true_at is not None
                        and (timestamp_sec - state.last_true_at) <= cfg.grace_period_sec
                    ):
                        state.total_duration_sec += dt
                    else:
                        state.is_active = False
                        state.active_since = None
        else:
            # Landmark unavailable: do NOT falsely trigger or count as observed.
            # End pending candidate; end active episode once grace period expires.
            state.pending_since = None
            if state.is_active and state.last_true_at is not None:
                if (timestamp_sec - state.last_true_at) > cfg.grace_period_sec:
                    state.is_active = False
                    state.active_since = None

        return self._build_stats(state, timestamp_sec, available)

    def get_all_stats(self, timestamp_sec: float) -> Dict[str, BehaviorEventStats]:
        return {
            name: self._build_stats(state, timestamp_sec, available=True)
            for name, state in self._states.items()
        }

    def reset(self) -> None:
        self._states = {
            name: _BehaviorState(name=name, thresholds=state.thresholds)
            for name, state in self._states.items()
        }

    @staticmethod
    def _build_stats(
        state: _BehaviorState, timestamp_sec: float, available: bool
    ) -> BehaviorEventStats:
        cfg = state.thresholds
        cutoff = timestamp_sec - cfg.rolling_window_sec
        events_in_window = sum(1 for ts in state.event_timestamps if ts >= cutoff)
        observed = state.observed_duration_sec
        pct = (state.total_duration_sec / observed * 100.0) if observed > 0 else 0.0
        pct = min(100.0, max(0.0, pct))
        window_minutes = max(cfg.rolling_window_sec / 60.0, 1e-6)
        epm = (
            (state.event_count / (observed / 60.0))
            if observed >= 10.0
            else (events_in_window / window_minutes)
        )
        current_dur = (
            max(0.0, timestamp_sec - state.active_since)
            if (state.is_active and state.active_since is not None)
            else 0.0
        )
        return BehaviorEventStats(
            behavior=state.name,
            active=state.is_active,
            available=available,
            event_count=state.event_count,
            current_duration_sec=current_dur,
            total_duration_sec=state.total_duration_sec,
            percentage_of_observed=pct,
            events_in_window=events_in_window,
            events_per_minute=epm,
            observed_duration_sec=observed,
        )
