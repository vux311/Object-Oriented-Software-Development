"""Optional Paho MQTT publisher for SwiftletCare AI Vision counts."""

from __future__ import annotations

import json
import time
from typing import Any, Callable, Optional

import paho.mqtt.client as mqtt

from config import MqttConfig
from daily_counter import DailyCounterStore, DailyCountSnapshot
from predator_detector import ALERT_TYPE_PREDATOR, VALID_PREDATOR_LABELS

MQTT_QOS_VISION_COUNT = 1
MQTT_QOS_VISION_ALERT = 1


class VisionMqttPublisher:
    """Publishes bird IN/OUT counts following docs/contracts.md section 2.4.

    Topic:
        swiftlet/{houseId}/{zoneId}/{deviceId}/vision/count
    Payload:
        {
            "in": <delta_in>,
            "out": <delta_out>,
            "totalInToday": <cumulative_in>,
            "totalOutToday": <cumulative_out>,
            "ts": <unix_timestamp_seconds>
        }
    """

    def __init__(
        self,
        config: MqttConfig,
        counter: Optional[DailyCounterStore] = None,
        monotonic_fn: Callable[[], float] = time.monotonic,
        time_fn: Callable[[], float] = time.time,
    ) -> None:
        self._config = config
        self._counter = counter
        self._monotonic = monotonic_fn
        self._time = time_fn

        self._client: Optional[mqtt.Client] = None
        self._connected = False
        self._last_publish_monotonic: float = self._monotonic()
        self._published_messages: int = 0
        self._published_alerts: int = 0

        # Fallback session tracking when no DailyCounterStore is attached.
        self._last_total_in: int = 0
        self._last_total_out: int = 0

    @property
    def topic(self) -> str:
        return self._config.vision_count_topic

    @property
    def alert_topic(self) -> str:
        return self._config.vision_alert_topic

    @property
    def is_connected(self) -> bool:
        return self._connected

    @property
    def published_messages(self) -> int:
        return self._published_messages

    @property
    def published_alerts(self) -> int:
        return self._published_alerts

    @property
    def counter(self) -> Optional[DailyCounterStore]:
        return self._counter

    def connect(self) -> bool:
        """Attempt to connect to the configured MQTT broker.

        Connection failures never raise; they print a clear warning so local
        video processing can continue uninterrupted.
        """
        if not self._config.enabled:
            print("[MQTT] Disabled (set MQTT_ENABLED=true or --enable-mqtt to enable).")
            return False

        if not self._config.broker_host:
            print(
                "[MQTT][WARNING] MQTT_ENABLED is true but MQTT_BROKER_HOST is empty. "
                "Continuing with local video processing only."
            )
            return False

        try:
            client = mqtt.Client(
                callback_api_version=mqtt.CallbackAPIVersion.VERSION2,
                client_id=self._config.client_id,
            )
            if self._config.username:
                client.username_pw_set(
                    username=self._config.username,
                    password=self._config.password,
                )
            if self._config.use_tls:
                client.tls_set()

            client.on_connect = self._on_connect
            client.on_disconnect = self._on_disconnect

            client.connect(
                host=self._config.broker_host,
                port=self._config.broker_port,
                keepalive=60,
            )
            client.loop_start()

            # Wait briefly for broker CONNACK without blocking video startup for long.
            deadline = self._monotonic() + 3.0
            while not self._connected and self._monotonic() < deadline:
                time.sleep(0.05)

            self._client = client
            self._last_publish_monotonic = self._monotonic()

            if self._connected:
                print(
                    f"[MQTT] Connected to {self._config.broker_host}:{self._config.broker_port} "
                    f"| topic: {self.topic} (QoS {MQTT_QOS_VISION_COUNT})"
                )
                return True

            print(
                f"[MQTT][WARNING] Timed out waiting for CONNACK from "
                f"{self._config.broker_host}:{self._config.broker_port}. "
                "Continuing with local video processing."
            )
            self._safe_cleanup_client()
            return False
        except Exception as exc:  # noqa: BLE001
            print(
                f"[MQTT][WARNING] Failed to connect to MQTT broker "
                f"{self._config.broker_host}:{self._config.broker_port}: {exc}. "
                "Continuing with local video processing."
            )
            self._safe_cleanup_client()
            return False

    def build_payload(
        self,
        delta_in: int,
        delta_out: int,
        total_in: int,
        total_out: int,
        timestamp_sec: Optional[int] = None,
    ) -> dict[str, int]:
        """Build the exact 5-field JSON payload defined in docs/contracts.md."""
        if min(delta_in, delta_out, total_in, total_out) < 0:
            raise ValueError(
                "Vision count payload values must be non-negative: "
                f"in={delta_in}, out={delta_out}, "
                f"totalInToday={total_in}, totalOutToday={total_out}."
            )

        ts_value = int(self._time() if timestamp_sec is None else timestamp_sec)
        return {
            "in": int(delta_in),
            "out": int(delta_out),
            "totalInToday": int(total_in),
            "totalOutToday": int(total_out),
            "ts": ts_value,
        }

    def build_alert_payload(
        self,
        label: str,
        confidence: float,
        image_url: str,
        timestamp_sec: Optional[int] = None,
    ) -> dict[str, Any]:
        """Build the exact vision/alert JSON payload defined in docs/contracts.md."""
        normalized_label = str(label).strip().lower()
        if normalized_label not in VALID_PREDATOR_LABELS:
            raise ValueError(
                f"Invalid predator label '{label}'. "
                f"Expected one of {sorted(VALID_PREDATOR_LABELS)}."
            )

        conf_value = float(confidence)
        if not 0.0 <= conf_value <= 1.0:
            raise ValueError(
                f"Predator confidence must be in [0, 1], got {confidence}."
            )

        cleaned_url = str(image_url).strip()
        if not cleaned_url:
            raise ValueError("Predator alert imageUrl must be a non-empty string.")

        ts_value = int(self._time() if timestamp_sec is None else timestamp_sec)
        return {
            "type": ALERT_TYPE_PREDATOR,
            "label": normalized_label,
            "confidence": round(conf_value, 4),
            "imageUrl": cleaned_url,
            "ts": ts_value,
        }

    def publish_predator_alert(
        self,
        label: str,
        confidence: float,
        image_url: str,
        timestamp_sec: Optional[int] = None,
    ) -> bool:
        """Publish a PREDATOR_DETECTED alert to vision/alert with QoS 1."""
        payload = self.build_alert_payload(
            label=label,
            confidence=confidence,
            image_url=image_url,
            timestamp_sec=timestamp_sec,
        )

        if not self._config.enabled or self._client is None or not self._connected:
            print(
                f"[MQTT][WARNING] MQTT not connected; cannot publish predator alert "
                f"for '{payload['label']}' to '{self.alert_topic}'."
            )
            return False

        payload_json = json.dumps(payload)
        try:
            info = self._client.publish(
                topic=self.alert_topic,
                payload=payload_json,
                qos=MQTT_QOS_VISION_ALERT,
            )
            if info.rc != mqtt.MQTT_ERR_SUCCESS:
                print(
                    f"[MQTT][WARNING] Predator alert publish returned error code {info.rc} "
                    f"for topic '{self.alert_topic}'."
                )
                return False

            self._published_alerts += 1
            print(f"[MQTT] Published alert to {self.alert_topic}: {payload_json}")
            return True
        except Exception as exc:  # noqa: BLE001
            print(
                f"[MQTT][WARNING] Failed to publish predator alert to "
                f"'{self.alert_topic}': {exc}."
            )
            return False

    def record_crossing(self, delta_in: int, delta_out: int) -> Optional[DailyCountSnapshot]:
        """Record new crossing events into the attached DailyCounterStore."""
        if self._counter is None:
            return None
        return self._counter.record(delta_in=delta_in, delta_out=delta_out)

    def maybe_publish(
        self,
        total_in: Optional[int] = None,
        total_out: Optional[int] = None,
        force: bool = False,
    ) -> bool:
        """Publish when pending counts changed or every publish_interval_sec seconds.

        When disconnected or if publish fails, pending deltas remain in the
        DailyCounterStore so no counts are lost before the next successful publish.
        """
        snapshot: Optional[DailyCountSnapshot] = None
        if self._counter is not None:
            snapshot = self._counter.snapshot()

        if not self._config.enabled or self._client is None or not self._connected:
            return False

        now = self._monotonic()
        if snapshot is not None:
            delta_in = snapshot.pending_in
            delta_out = snapshot.pending_out
            cumulative_in = snapshot.total_in_today
            cumulative_out = snapshot.total_out_today
        else:
            if total_in is None or total_out is None:
                raise ValueError(
                    "total_in and total_out are required when no DailyCounterStore is configured."
                )
            delta_in = max(0, total_in - self._last_total_in)
            delta_out = max(0, total_out - self._last_total_out)
            cumulative_in = total_in
            cumulative_out = total_out

        counts_changed = delta_in > 0 or delta_out > 0
        interval_elapsed = (
            now - self._last_publish_monotonic
        ) >= self._config.publish_interval_sec

        if not (force or counts_changed or interval_elapsed):
            return False

        payload = self.build_payload(
            delta_in=delta_in,
            delta_out=delta_out,
            total_in=cumulative_in,
            total_out=cumulative_out,
        )
        payload_json = json.dumps(payload)

        try:
            info = self._client.publish(
                topic=self.topic,
                payload=payload_json,
                qos=MQTT_QOS_VISION_COUNT,
            )
            if info.rc != mqtt.MQTT_ERR_SUCCESS:
                print(
                    f"[MQTT][WARNING] Publish returned error code {info.rc} "
                    f"for topic '{self.topic}'. Keeping pending counts for retry."
                )
                return False

            if snapshot is not None and self._counter is not None:
                self._counter.mark_published(
                    published_in=delta_in,
                    published_out=delta_out,
                    snapshot_date=snapshot.date,
                )
            else:
                self._last_total_in = cumulative_in
                self._last_total_out = cumulative_out

            self._last_publish_monotonic = now
            self._published_messages += 1
            print(f"[MQTT] Published to {self.topic}: {payload_json}")
            return True
        except Exception as exc:  # noqa: BLE001
            print(
                f"[MQTT][WARNING] Failed to publish count to '{self.topic}': {exc}. "
                "Keeping pending counts for retry."
            )
            return False

    def close(self) -> None:
        """Cleanly disconnect from the MQTT broker if connected."""
        self._safe_cleanup_client()

    def _safe_cleanup_client(self) -> None:
        if self._client is not None:
            try:
                self._client.loop_stop()
                self._client.disconnect()
            except Exception as exc:  # noqa: BLE001
                print(f"[MQTT][WARNING] Error while disconnecting MQTT client: {exc}")
            finally:
                self._client = None
                self._connected = False

    def _on_connect(
        self,
        _client: mqtt.Client,
        _userdata: Any,
        _flags: Any,
        reason_code: Any,
        _properties: Any = None,
    ) -> None:
        if getattr(reason_code, "is_failure", False) or str(reason_code) not in {
            "Success",
            "0",
        }:
            self._connected = False
            print(
                f"[MQTT][WARNING] Broker rejected connection (reason: {reason_code})."
            )
        else:
            self._connected = True

    def _on_disconnect(
        self,
        _client: mqtt.Client,
        _userdata: Any,
        _disconnect_flags: Any,
        reason_code: Any,
        _properties: Any = None,
    ) -> None:
        was_connected = self._connected
        self._connected = False
        if was_connected and str(reason_code) not in {"Normal disconnection", "Success", "0"}:
            print(
                f"[MQTT][WARNING] Disconnected from MQTT broker (reason: {reason_code})."
            )
