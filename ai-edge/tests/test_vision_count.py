"""Unit tests for SwiftletCare [SW-10] vision/count daily counter and MQTT publishing."""

from __future__ import annotations

import json
import sys
import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

import paho.mqtt.client as mqtt

# Ensure ai-edge/ modules are importable regardless of working directory.
AI_EDGE_DIR = Path(__file__).resolve().parent.parent
if str(AI_EDGE_DIR) not in sys.path:
    sys.path.insert(0, str(AI_EDGE_DIR))

from config import MqttConfig
from daily_counter import DailyCounterStore
from mqtt_publisher import MQTT_QOS_VISION_COUNT, VisionMqttPublisher

HCM_TZ = ZoneInfo("Asia/Ho_Chi_Minh")


class FakeClock:
    """Deterministic wall-clock helper for testing timezone rollovers."""

    def __init__(self, current: datetime) -> None:
        self.current = current

    def __call__(self) -> datetime:
        return self.current

    def set(self, new_time: datetime) -> None:
        self.current = new_time


class FakeMonotonic:
    """Deterministic monotonic clock for testing 30-second publish intervals."""

    def __init__(self, value: float = 100.0) -> None:
        self.value = value

    def __call__(self) -> float:
        return self.value

    def advance(self, seconds: float) -> None:
        self.value += seconds


class FakePublishInfo:
    def __init__(self, rc: int = mqtt.MQTT_ERR_SUCCESS) -> None:
        self.rc = rc


class FakeMqttClient:
    """In-memory stand-in for paho.mqtt.client.Client."""

    def __init__(self, rc: int = mqtt.MQTT_ERR_SUCCESS, raise_on_publish: bool = False) -> None:
        self.rc = rc
        self.raise_on_publish = raise_on_publish
        self.published: list[dict[str, Any]] = []

    def publish(self, topic: str, payload: str, qos: int = 0) -> FakePublishInfo:
        if self.raise_on_publish:
            raise OSError("Simulated socket failure")
        if self.rc == mqtt.MQTT_ERR_SUCCESS:
            self.published.append(
                {
                    "topic": topic,
                    "payload_raw": payload,
                    "payload": json.loads(payload),
                    "qos": qos,
                }
            )
        return FakePublishInfo(rc=self.rc)


def _make_mqtt_config(interval_sec: int = 30) -> MqttConfig:
    return MqttConfig(
        enabled=True,
        broker_host="broker.test.local",
        broker_port=1883,
        username=None,
        password=None,
        use_tls=False,
        house_id="house_01",
        zone_id="zone_floor1",
        device_id="cam_01",
        client_id="swiftletcare-ai-edge-cam_01",
        publish_interval_sec=interval_sec,
    )


def _attach_connected_client(
    publisher: VisionMqttPublisher,
    client: FakeMqttClient,
) -> None:
    publisher._client = client  # type: ignore[assignment]
    publisher._connected = True


class DailyCounterAndVisionMqttTests(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp_dir = tempfile.TemporaryDirectory()
        self.state_path = Path(self._tmp_dir.name) / "state" / "daily_count_state.json"

    def tearDown(self) -> None:
        self._tmp_dir.cleanup()

    def test_daily_counter_persists_across_restart(self) -> None:
        clock = FakeClock(datetime(2026, 5, 10, 9, 15, 0, tzinfo=HCM_TZ))

        store_first_run = DailyCounterStore(
            state_path=self.state_path,
            timezone_name="Asia/Ho_Chi_Minh",
            clock=clock,
        )
        store_first_run.record(delta_in=12, delta_out=4)
        store_first_run.mark_published(published_in=12, published_out=4)
        store_first_run.record(delta_in=3, delta_out=1)

        # Simulate process restart on the same day.
        clock.set(datetime(2026, 5, 10, 14, 30, 0, tzinfo=HCM_TZ))
        store_after_restart = DailyCounterStore(
            state_path=self.state_path,
            timezone_name="Asia/Ho_Chi_Minh",
            clock=clock,
        )
        snap = store_after_restart.snapshot()

        self.assertEqual(snap.date, "2026-05-10")
        self.assertEqual(snap.total_in_today, 15)
        self.assertEqual(snap.total_out_today, 5)
        # Unpublished delta from before restart is preserved.
        self.assertEqual(snap.pending_in, 3)
        self.assertEqual(snap.pending_out, 1)

    def test_daily_counter_resets_at_new_day_asia_ho_chi_minh(self) -> None:
        # 2026-05-10 16:59:30 UTC == 2026-05-10 23:59:30 Asia/Ho_Chi_Minh
        clock = FakeClock(datetime(2026, 5, 10, 16, 59, 30, tzinfo=timezone.utc))
        store = DailyCounterStore(
            state_path=self.state_path,
            timezone_name="Asia/Ho_Chi_Minh",
            clock=clock,
        )
        store.record(delta_in=20, delta_out=11)
        self.assertEqual(store.snapshot().date, "2026-05-10")
        self.assertEqual(store.snapshot().total_in_today, 20)

        # 2026-05-10 17:00:05 UTC == 2026-05-11 00:00:05 Asia/Ho_Chi_Minh (new day!)
        clock.set(datetime(2026, 5, 10, 17, 0, 5, tzinfo=timezone.utc))
        snap_after_midnight = store.snapshot()

        self.assertEqual(snap_after_midnight.date, "2026-05-11")
        self.assertEqual(snap_after_midnight.total_in_today, 0)
        self.assertEqual(snap_after_midnight.total_out_today, 0)
        self.assertEqual(snap_after_midnight.pending_in, 0)
        self.assertEqual(snap_after_midnight.pending_out, 0)

        # Verify reset also holds when restarting on the new day.
        restarted = DailyCounterStore(
            state_path=self.state_path,
            timezone_name="Asia/Ho_Chi_Minh",
            clock=clock,
        )
        self.assertEqual(restarted.snapshot().date, "2026-05-11")
        self.assertEqual(restarted.snapshot().total_in_today, 0)
        self.assertEqual(restarted.snapshot().total_out_today, 0)

    def test_delta_in_out_calculation_and_no_loss_on_disconnect(self) -> None:
        clock = FakeClock(datetime(2026, 5, 10, 10, 0, 0, tzinfo=HCM_TZ))
        mono = FakeMonotonic(100.0)
        store = DailyCounterStore(self.state_path, "Asia/Ho_Chi_Minh", clock=clock)
        publisher = VisionMqttPublisher(
            config=_make_mqtt_config(interval_sec=30),
            counter=store,
            monotonic_fn=mono,
            time_fn=lambda: 1734180030.87,
        )
        fake_client = FakeMqttClient()
        _attach_connected_client(publisher, fake_client)

        # Batch 1: connected -> publishes delta (5, 2)
        store.record(delta_in=5, delta_out=2)
        self.assertTrue(publisher.maybe_publish())
        self.assertEqual(len(fake_client.published), 1)
        self.assertEqual(fake_client.published[0]["payload"]["in"], 5)
        self.assertEqual(fake_client.published[0]["payload"]["out"], 2)
        self.assertEqual(fake_client.published[0]["payload"]["totalInToday"], 5)
        self.assertEqual(fake_client.published[0]["payload"]["totalOutToday"], 2)

        # Disconnect MQTT while birds keep crossing
        publisher._connected = False
        store.record(delta_in=4, delta_out=1)
        self.assertFalse(publisher.maybe_publish())
        store.record(delta_in=3, delta_out=2)
        self.assertFalse(publisher.maybe_publish())

        # Reconnect, but broker returns publish error once -> still must not lose pending counts
        publisher._connected = True
        fake_client.rc = mqtt.MQTT_ERR_NO_CONN
        self.assertFalse(publisher.maybe_publish())
        self.assertEqual(store.snapshot().pending_in, 7)
        self.assertEqual(store.snapshot().pending_out, 3)

        # Broker recovers -> publishes full accumulated delta (7, 3) and totals (12, 5)
        fake_client.rc = mqtt.MQTT_ERR_SUCCESS
        self.assertTrue(publisher.maybe_publish())
        self.assertEqual(len(fake_client.published), 2)
        second_payload = fake_client.published[1]["payload"]
        self.assertEqual(second_payload["in"], 7)
        self.assertEqual(second_payload["out"], 3)
        self.assertEqual(second_payload["totalInToday"], 12)
        self.assertEqual(second_payload["totalOutToday"], 5)

        # Pending deltas cleared after successful publish
        self.assertEqual(store.snapshot().pending_in, 0)
        self.assertEqual(store.snapshot().pending_out, 0)

    def test_payload_schema_exact_five_fields_and_int_timestamp(self) -> None:
        clock = FakeClock(datetime(2026, 5, 10, 10, 0, 0, tzinfo=HCM_TZ))
        mono = FakeMonotonic(100.0)
        store = DailyCounterStore(self.state_path, "Asia/Ho_Chi_Minh", clock=clock)
        publisher = VisionMqttPublisher(
            config=_make_mqtt_config(interval_sec=30),
            counter=store,
            monotonic_fn=mono,
            time_fn=lambda: 1734180030.99,
        )
        fake_client = FakeMqttClient()
        _attach_connected_client(publisher, fake_client)

        store.record(delta_in=14, delta_out=3)
        self.assertTrue(publisher.maybe_publish())

        record = fake_client.published[0]
        self.assertEqual(
            record["topic"],
            "swiftlet/house_01/zone_floor1/cam_01/vision/count",
        )
        payload = record["payload"]
        self.assertEqual(
            set(payload.keys()),
            {"in", "out", "totalInToday", "totalOutToday", "ts"},
        )
        self.assertEqual(len(payload), 5)
        for key, value in payload.items():
            self.assertIs(type(value), int, f"Field '{key}' must be an int, got {type(value)}")
        self.assertEqual(payload["ts"], 1734180030)

    def test_publish_every_30_seconds_and_on_count_change(self) -> None:
        clock = FakeClock(datetime(2026, 5, 10, 10, 0, 0, tzinfo=HCM_TZ))
        mono = FakeMonotonic(100.0)
        store = DailyCounterStore(self.state_path, "Asia/Ho_Chi_Minh", clock=clock)
        publisher = VisionMqttPublisher(
            config=_make_mqtt_config(interval_sec=30),
            counter=store,
            monotonic_fn=mono,
            time_fn=lambda: 1734180000.0,
        )
        fake_client = FakeMqttClient()
        _attach_connected_client(publisher, fake_client)

        # No change and < 30s -> should NOT publish
        mono.advance(10.0)
        self.assertFalse(publisher.maybe_publish())
        mono.advance(19.9)
        self.assertFalse(publisher.maybe_publish())

        # Reaches 30s -> periodic heartbeat publish with delta 0/0
        mono.advance(0.1)
        self.assertTrue(publisher.maybe_publish())
        self.assertEqual(len(fake_client.published), 1)
        self.assertEqual(fake_client.published[0]["payload"]["in"], 0)
        self.assertEqual(fake_client.published[0]["payload"]["out"], 0)

        # Count changes only 2 seconds later -> publishes immediately
        mono.advance(2.0)
        store.record(delta_in=1, delta_out=0)
        self.assertTrue(publisher.maybe_publish())
        self.assertEqual(len(fake_client.published), 2)
        self.assertEqual(fake_client.published[1]["payload"]["in"], 1)
        self.assertEqual(fake_client.published[1]["payload"]["totalInToday"], 1)

        # Again, 29s later with no change -> should NOT publish
        mono.advance(29.0)
        self.assertFalse(publisher.maybe_publish())

        # 30s after the change-triggered publish -> publishes periodic update
        mono.advance(1.0)
        self.assertTrue(publisher.maybe_publish())
        self.assertEqual(len(fake_client.published), 3)
        self.assertEqual(fake_client.published[2]["payload"]["in"], 0)
        self.assertEqual(fake_client.published[2]["payload"]["totalInToday"], 1)

    def test_mqtt_publish_uses_qos_1(self) -> None:
        clock = FakeClock(datetime(2026, 5, 10, 10, 0, 0, tzinfo=HCM_TZ))
        mono = FakeMonotonic(100.0)
        store = DailyCounterStore(self.state_path, "Asia/Ho_Chi_Minh", clock=clock)
        publisher = VisionMqttPublisher(
            config=_make_mqtt_config(interval_sec=30),
            counter=store,
            monotonic_fn=mono,
            time_fn=lambda: 1734180030.0,
        )
        fake_client = FakeMqttClient()
        _attach_connected_client(publisher, fake_client)

        store.record(delta_in=2, delta_out=0)
        self.assertTrue(publisher.maybe_publish())

        self.assertEqual(MQTT_QOS_VISION_COUNT, 1)
        self.assertEqual(fake_client.published[0]["qos"], 1)

    def test_corrupted_state_file_recovers_cleanly(self) -> None:
        self.state_path.parent.mkdir(parents=True, exist_ok=True)
        self.state_path.write_text("{corrupted json", encoding="utf-8")

        clock = FakeClock(datetime(2026, 5, 10, 8, 0, 0, tzinfo=HCM_TZ))
        store = DailyCounterStore(self.state_path, "Asia/Ho_Chi_Minh", clock=clock)
        snap = store.snapshot()

        self.assertEqual(snap.date, "2026-05-10")
        self.assertEqual(snap.total_in_today, 0)
        self.assertEqual(snap.total_out_today, 0)


if __name__ == "__main__":
    unittest.main()
