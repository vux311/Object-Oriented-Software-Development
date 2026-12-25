"""Persistent daily IN/OUT bird counter with timezone-aware midnight reset."""

from __future__ import annotations

import json
import os
import tempfile
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone, tzinfo
from pathlib import Path
from typing import Callable, Optional
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

DEFAULT_TIMEZONE = "Asia/Ho_Chi_Minh"
DEFAULT_STATE_FILENAME = "daily_count_state.json"


def resolve_timezone(tz_name: str = DEFAULT_TIMEZONE) -> tzinfo:
    """Resolve an IANA timezone name, with a fixed UTC+7 fallback for Asia/Ho_Chi_Minh."""
    normalized = tz_name.strip() or DEFAULT_TIMEZONE
    try:
        return ZoneInfo(normalized)
    except ZoneInfoNotFoundError:
        if normalized == "Asia/Ho_Chi_Minh":
            return timezone(timedelta(hours=7), name="Asia/Ho_Chi_Minh")
        raise


@dataclass(frozen=True)
class DailyCountSnapshot:
    """Immutable view of the current day's counters and pending MQTT deltas."""

    date: str
    pending_in: int
    pending_out: int
    total_in_today: int
    total_out_today: int


class DailyCounterStore:
    """Manages persistent daily IN/OUT totals and unpublished MQTT deltas.

    State is stored as JSON using atomic file replacement so sudden restarts
    cannot corrupt the counter file. Counters automatically reset when the
    calendar date advances in the configured timezone (default: Asia/Ho_Chi_Minh).
    """

    def __init__(
        self,
        state_path: Path,
        timezone_name: str = DEFAULT_TIMEZONE,
        clock: Optional[Callable[[], datetime]] = None,
    ) -> None:
        self._state_path = Path(state_path)
        self._timezone_name = timezone_name.strip() or DEFAULT_TIMEZONE
        self._tz = resolve_timezone(self._timezone_name)
        self._clock = clock or (lambda: datetime.now(self._tz))

        self._date: str = self._current_date_str()
        self._total_in_today: int = 0
        self._total_out_today: int = 0
        self._pending_in: int = 0
        self._pending_out: int = 0

        self._load_state()
        self.ensure_current_day()

    @property
    def state_path(self) -> Path:
        return self._state_path

    @property
    def timezone_name(self) -> str:
        return self._timezone_name

    def _now(self) -> datetime:
        current = self._clock()
        if current.tzinfo is None:
            return current.replace(tzinfo=self._tz)
        return current.astimezone(self._tz)

    def _current_date_str(self) -> str:
        return self._now().date().isoformat()

    def ensure_current_day(self) -> bool:
        """Reset all daily counters if the calendar date changed in the target timezone.

        Returns True if a rollover reset occurred.
        """
        today = self._current_date_str()
        if today == self._date:
            return False

        self._date = today
        self._total_in_today = 0
        self._total_out_today = 0
        self._pending_in = 0
        self._pending_out = 0
        self._persist_state()
        return True

    def record(self, delta_in: int, delta_out: int) -> DailyCountSnapshot:
        """Add new IN/OUT crossing events to today's totals and pending deltas."""
        if delta_in < 0 or delta_out < 0:
            raise ValueError(
                f"Crossing deltas must be non-negative, got in={delta_in}, out={delta_out}."
            )

        self.ensure_current_day()
        if delta_in > 0 or delta_out > 0:
            self._total_in_today += int(delta_in)
            self._total_out_today += int(delta_out)
            self._pending_in += int(delta_in)
            self._pending_out += int(delta_out)
            self._persist_state()

        return self._build_snapshot()

    def snapshot(self) -> DailyCountSnapshot:
        """Return today's current counts after checking for midnight rollover."""
        self.ensure_current_day()
        return self._build_snapshot()

    def mark_published(
        self,
        published_in: int,
        published_out: int,
        snapshot_date: Optional[str] = None,
    ) -> DailyCountSnapshot:
        """Acknowledge a successful MQTT publish and subtract its deltas from pending."""
        if published_in < 0 or published_out < 0:
            raise ValueError(
                f"Published deltas must be non-negative, got in={published_in}, out={published_out}."
            )

        self.ensure_current_day()
        # Do not clear today's pending counts with an acknowledgment from a previous day.
        if snapshot_date is not None and snapshot_date != self._date:
            return self._build_snapshot()

        if published_in > 0 or published_out > 0:
            self._pending_in = max(0, self._pending_in - int(published_in))
            self._pending_out = max(0, self._pending_out - int(published_out))
            self._persist_state()

        return self._build_snapshot()

    def _build_snapshot(self) -> DailyCountSnapshot:
        return DailyCountSnapshot(
            date=self._date,
            pending_in=self._pending_in,
            pending_out=self._pending_out,
            total_in_today=self._total_in_today,
            total_out_today=self._total_out_today,
        )

    def _load_state(self) -> None:
        if not self._state_path.exists():
            self._persist_state()
            return

        try:
            raw = json.loads(self._state_path.read_text(encoding="utf-8"))
            if not isinstance(raw, dict):
                raise ValueError("State payload is not a JSON object.")

            stored_date = str(raw["date"])
            total_in = int(raw["totalInToday"])
            total_out = int(raw["totalOutToday"])
            pending_in = int(raw.get("pendingIn", 0))
            pending_out = int(raw.get("pendingOut", 0))

            if min(total_in, total_out, pending_in, pending_out) < 0:
                raise ValueError("Counter values cannot be negative.")

            self._date = stored_date
            self._total_in_today = total_in
            self._total_out_today = total_out
            self._pending_in = pending_in
            self._pending_out = pending_out
        except Exception as exc:  # noqa: BLE001
            print(
                f"[COUNTER][WARNING] Failed to load daily counter state from "
                f"'{self._state_path}': {exc}. Resetting state for {self._date}."
            )
            self._total_in_today = 0
            self._total_out_today = 0
            self._pending_in = 0
            self._pending_out = 0
            self._persist_state()

    def _persist_state(self) -> None:
        payload = {
            "date": self._date,
            "timezone": self._timezone_name,
            "totalInToday": self._total_in_today,
            "totalOutToday": self._total_out_today,
            "pendingIn": self._pending_in,
            "pendingOut": self._pending_out,
        }
        try:
            self._state_path.parent.mkdir(parents=True, exist_ok=True)
            fd, tmp_name = tempfile.mkstemp(
                prefix=".daily_count_",
                suffix=".tmp",
                dir=str(self._state_path.parent),
            )
            try:
                with os.fdopen(fd, "w", encoding="utf-8") as tmp_file:
                    json.dump(payload, tmp_file, indent=2)
                    tmp_file.flush()
                    os.fsync(tmp_file.fileno())
                os.replace(tmp_name, self._state_path)
            except Exception:
                if os.path.exists(tmp_name):
                    os.unlink(tmp_name)
                raise
        except Exception as exc:  # noqa: BLE001
            print(
                f"[COUNTER][WARNING] Failed to persist daily counter state to "
                f"'{self._state_path}': {exc}."
            )
