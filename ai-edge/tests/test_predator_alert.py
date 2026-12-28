"""Unit tests for SwiftletCare [SW-17] predator detection, MinIO upload, and vision/alert."""

from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path
from typing import Any

import cv2
import numpy as np
import paho.mqtt.client as mqtt

AI_EDGE_DIR = Path(__file__).resolve().parent.parent
if str(AI_EDGE_DIR) not in sys.path:
    sys.path.insert(0, str(AI_EDGE_DIR))

from config import MqttConfig, resolve_video_source
from media_uploader import MediaUploader
from mqtt_publisher import MQTT_QOS_VISION_ALERT, VisionMqttPublisher
from predator_detector import (
    PredatorAlertPipeline,
    PredatorAlertTracker,
    PredatorDetection,
    PredatorDetector,
    annotate_predator_frame,
    encode_frame_jpeg,
)


class FakeMonotonic:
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
    def __init__(self, rc: int = mqtt.MQTT_ERR_SUCCESS) -> None:
        self.rc = rc
        self.published: list[dict[str, Any]] = []

    def publish(self, topic: str, payload: str, qos: int = 0) -> FakePublishInfo:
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


class FakeHttpResponse:
    def __init__(self, status_code: int, json_body: Any, text: str = "") -> None:
        self.status_code = status_code
        self._json_body = json_body
        self.text = text

    def json(self) -> Any:
        return self._json_body


class FakeHttpSession:
    def __init__(self, response: FakeHttpResponse | None = None, exc: Exception | None = None) -> None:
        self.response = response
        self.exc = exc
        self.calls: list[dict[str, Any]] = []

    def post(
        self,
        url: str,
        files: Any = None,
        headers: Any = None,
        timeout: float = 10.0,
    ) -> FakeHttpResponse:
        self.calls.append(
            {
                "url": url,
                "files": files,
                "headers": headers,
                "timeout": timeout,
            }
        )
        if self.exc is not None:
            raise self.exc
        assert self.response is not None
        return self.response


class FakePredatorDetector:
    def __init__(self, sequence: list[list[PredatorDetection]]) -> None:
        self._sequence = list(sequence)
        self._idx = 0

    def detect(self, _frame: np.ndarray) -> list[PredatorDetection]:
        if self._idx >= len(self._sequence):
            return []
        result = self._sequence[self._idx]
        self._idx += 1
        return result


def _make_mqtt_config() -> MqttConfig:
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
        publish_interval_sec=30,
    )


class PredatorAlertTrackerTests(unittest.TestCase):
    def test_requires_three_consecutive_frames_at_least_0_7_confidence(self) -> None:
        mono = FakeMonotonic(100.0)
        tracker = PredatorAlertTracker(
            confidence_threshold=0.7,
            consecutive_frames=3,
            cooldown_sec=20.0,
            monotonic_fn=mono,
        )
        rat_box = (10.0, 20.0, 110.0, 120.0)

        # Frame 1 & 2: below required 3 consecutive frames -> no alert
        self.assertEqual(
            tracker.update([PredatorDetection("rat", 0.70, rat_box)]), []
        )
        self.assertEqual(tracker.streak_for("rat"), 1)

        self.assertEqual(
            tracker.update([PredatorDetection("rat", 0.85, rat_box)]), []
        )
        self.assertEqual(tracker.streak_for("rat"), 2)

        # Frame 3: reaches 3 consecutive frames -> alert fires!
        events = tracker.update([PredatorDetection("rat", 0.91, rat_box)])
        self.assertEqual(len(events), 1)
        self.assertEqual(events[0].label, "rat")
        self.assertAlmostEqual(events[0].confidence, 0.91)
        self.assertEqual(events[0].consecutive_frames, 3)

    def test_streak_resets_when_confidence_drops_below_0_7_or_missing(self) -> None:
        mono = FakeMonotonic(100.0)
        tracker = PredatorAlertTracker(
            confidence_threshold=0.7,
            consecutive_frames=3,
            cooldown_sec=20.0,
            monotonic_fn=mono,
        )
        snake_box = (5.0, 5.0, 90.0, 80.0)

        self.assertEqual(
            tracker.update([PredatorDetection("snake", 0.88, snake_box)]), []
        )
        self.assertEqual(
            tracker.update([PredatorDetection("snake", 0.80, snake_box)]), []
        )
        # Frame 3 drops to 0.69 (< 0.7) -> streak resets to 0
        self.assertEqual(
            tracker.update([PredatorDetection("snake", 0.69, snake_box)]), []
        )
        self.assertEqual(tracker.streak_for("snake"), 0)

        # Must accumulate 3 fresh consecutive frames again
        self.assertEqual(
            tracker.update([PredatorDetection("snake", 0.78, snake_box)]), []
        )
        self.assertEqual(
            tracker.update([PredatorDetection("snake", 0.82, snake_box)]), []
        )
        events = tracker.update([PredatorDetection("snake", 0.86, snake_box)])
        self.assertEqual(len(events), 1)
        self.assertEqual(events[0].label, "snake")

    def test_ignores_invalid_labels_outside_rat_snake_owl(self) -> None:
        mono = FakeMonotonic(100.0)
        tracker = PredatorAlertTracker(monotonic_fn=mono)
        box = (0.0, 0.0, 50.0, 50.0)

        for _ in range(5):
            events = tracker.update(
                [
                    PredatorDetection("bird", 0.99, box),
                    PredatorDetection("cat", 0.95, box),
                    PredatorDetection("person", 0.92, box),
                ]
            )
            self.assertEqual(events, [])

    def test_cooldown_prevents_spam_per_label_independently(self) -> None:
        mono = FakeMonotonic(100.0)
        tracker = PredatorAlertTracker(
            confidence_threshold=0.7,
            consecutive_frames=3,
            cooldown_sec=20.0,
            monotonic_fn=mono,
        )
        rat_det = PredatorDetection("rat", 0.90, (10.0, 10.0, 60.0, 60.0))
        owl_det = PredatorDetection("owl", 0.88, (80.0, 20.0, 160.0, 120.0))

        # Trigger rat at t=100s
        tracker.update([rat_det])
        tracker.update([rat_det])
        events = tracker.update([rat_det])
        self.assertEqual([e.label for e in events], ["rat"])

        # During cooldown (t=105s..119s), rat is suppressed, while owl still triggers independently
        mono.advance(5.0)
        self.assertEqual(tracker.update([rat_det, owl_det]), [])
        mono.advance(5.0)
        self.assertEqual(tracker.update([rat_det, owl_det]), [])
        mono.advance(5.0)
        events = tracker.update([rat_det, owl_det])
        self.assertEqual([e.label for e in events], ["owl"])

        # At t=119.5s (< 20s since rat at t=100s), rat still suppressed
        mono.advance(4.5)
        self.assertEqual(tracker.update([rat_det]), [])

        # At t=120.0s (>= 20s since rat at t=100s), rat triggers again
        mono.advance(0.5)
        events = tracker.update([rat_det])
        self.assertEqual([e.label for e in events], ["rat"])


class MediaUploaderAndMqttAlertTests(unittest.TestCase):
    def test_media_uploader_sends_multipart_file_and_returns_image_url(self) -> None:
        fake_session = FakeHttpSession(
            response=FakeHttpResponse(
                status_code=201,
                json_body={
                    "imageUrl": "http://localhost:9000/swiftletcare/cam_01_rat_1734180035.jpg"
                },
            )
        )
        uploader = MediaUploader(
            backend_url="http://localhost:3001/",
            timeout_sec=8.0,
            auth_token="secret-jwt",
            session=fake_session,
        )

        image_url = uploader.upload_jpeg(b"\xff\xd8\xffdemo-jpeg", filename="cam_01_rat.jpg")

        self.assertEqual(
            image_url,
            "http://localhost:9000/swiftletcare/cam_01_rat_1734180035.jpg",
        )
        self.assertEqual(len(fake_session.calls), 1)
        call = fake_session.calls[0]
        self.assertEqual(call["url"], "http://localhost:3001/api/media/upload")
        self.assertEqual(call["timeout"], 8.0)
        self.assertEqual(call["headers"], {"Authorization": "Bearer secret-jwt"})
        self.assertIn("file", call["files"])
        fname, data, content_type = call["files"]["file"]
        self.assertEqual(fname, "cam_01_rat.jpg")
        self.assertEqual(data, b"\xff\xd8\xffdemo-jpeg")
        self.assertEqual(content_type, "image/jpeg")

    def test_media_uploader_returns_none_on_http_error(self) -> None:
        fake_session = FakeHttpSession(
            response=FakeHttpResponse(status_code=500, json_body={"error": "boom"}, text="Server Error")
        )
        uploader = MediaUploader(backend_url="http://localhost:3001", session=fake_session)
        self.assertIsNone(uploader.upload_jpeg(b"\xff\xd8\xffdemo", filename="err.jpg"))

    def test_mqtt_vision_alert_payload_schema_and_qos_1(self) -> None:
        publisher = VisionMqttPublisher(
            config=_make_mqtt_config(),
            time_fn=lambda: 1734180035.9,
        )
        fake_client = FakeMqttClient()
        publisher._client = fake_client  # type: ignore[assignment]
        publisher._connected = True

        ok = publisher.publish_predator_alert(
            label="RAT",
            confidence=0.91234,
            image_url="https://storage.swiftletcare.local/alerts/cam01_1734180035.jpg",
        )
        self.assertTrue(ok)
        self.assertEqual(publisher.published_alerts, 1)
        self.assertEqual(MQTT_QOS_VISION_ALERT, 1)

        sent = fake_client.published[0]
        self.assertEqual(sent["topic"], "swiftlet/house_01/zone_floor1/cam_01/vision/alert")
        self.assertEqual(sent["qos"], 1)

        payload = sent["payload"]
        self.assertEqual(
            set(payload.keys()),
            {"type", "label", "confidence", "imageUrl", "ts"},
        )
        self.assertEqual(payload["type"], "PREDATOR_DETECTED")
        self.assertEqual(payload["label"], "rat")
        self.assertAlmostEqual(payload["confidence"], 0.9123)
        self.assertEqual(
            payload["imageUrl"],
            "https://storage.swiftletcare.local/alerts/cam01_1734180035.jpg",
        )
        self.assertIs(type(payload["ts"]), int)
        self.assertEqual(payload["ts"], 1734180035)

    def test_build_alert_payload_rejects_invalid_label_or_empty_url(self) -> None:
        publisher = VisionMqttPublisher(config=_make_mqtt_config())
        with self.assertRaises(ValueError):
            publisher.build_alert_payload("bird", 0.9, "http://example.com/a.jpg")
        with self.assertRaises(ValueError):
            publisher.build_alert_payload("rat", 0.9, "   ")

    def test_end_to_end_predator_pipeline_uploads_bbox_jpeg_and_publishes_alert(self) -> None:
        rat_det = PredatorDetection("rat", 0.91, (40.0, 50.0, 180.0, 160.0))
        detector = FakePredatorDetector([[rat_det], [rat_det], [rat_det]])
        mono = FakeMonotonic(200.0)
        tracker = PredatorAlertTracker(
            confidence_threshold=0.7,
            consecutive_frames=3,
            cooldown_sec=20.0,
            monotonic_fn=mono,
        )
        fake_session = FakeHttpSession(
            response=FakeHttpResponse(
                status_code=201,
                json_body={"imageUrl": "http://minio.local/alerts/cam_01_rat_1734180035.jpg"},
            )
        )
        uploader = MediaUploader(backend_url="http://localhost:3001", session=fake_session)
        publisher = VisionMqttPublisher(
            config=_make_mqtt_config(),
            time_fn=lambda: 1734180035.0,
        )
        fake_client = FakeMqttClient()
        publisher._client = fake_client  # type: ignore[assignment]
        publisher._connected = True

        with tempfile.TemporaryDirectory() as tmp_dir:
            pipeline = PredatorAlertPipeline(
                detector=detector,
                tracker=tracker,
                uploader=uploader,
                mqtt_publisher=publisher,
                device_id="cam_01",
                snapshot_dir=Path(tmp_dir),
                time_fn=lambda: 1734180035.0,
            )

            raw_frame = np.zeros((240, 320, 3), dtype=np.uint8)
            pipeline.process_frame(raw_frame)
            pipeline.process_frame(raw_frame)
            self.assertEqual(len(fake_session.calls), 0)
            self.assertEqual(len(fake_client.published), 0)

            pipeline.process_frame(raw_frame)

            self.assertEqual(pipeline.alerts_triggered, 1)
            self.assertEqual(pipeline.alerts_published, 1)
            self.assertEqual(len(fake_session.calls), 1)
            self.assertEqual(len(fake_client.published), 1)

            # Verify uploaded bytes decode as a valid JPEG with non-black bbox pixels drawn
            uploaded_bytes = fake_session.calls[0]["files"]["file"][1]
            decoded = cv2.imdecode(
                np.frombuffer(uploaded_bytes, dtype=np.uint8), cv2.IMREAD_COLOR
            )
            self.assertIsNotNone(decoded)
            self.assertGreater(int(decoded.sum()), 0)

            alert_msg = fake_client.published[0]
            self.assertEqual(
                alert_msg["topic"],
                "swiftlet/house_01/zone_floor1/cam_01/vision/alert",
            )
            self.assertEqual(alert_msg["qos"], 1)
            self.assertEqual(
                alert_msg["payload"],
                {
                    "type": "PREDATOR_DETECTED",
                    "label": "rat",
                    "confidence": 0.91,
                    "imageUrl": "http://minio.local/alerts/cam_01_rat_1734180035.jpg",
                    "ts": 1734180035,
                },
            )

    def test_pipeline_does_not_publish_mqtt_when_upload_fails(self) -> None:
        owl_det = PredatorDetection("owl", 0.88, (20.0, 20.0, 120.0, 120.0))
        detector = FakePredatorDetector([[owl_det], [owl_det], [owl_det]])
        tracker = PredatorAlertTracker(monotonic_fn=FakeMonotonic(50.0))
        fake_session = FakeHttpSession(exc=ConnectionError("MinIO offline"))
        uploader = MediaUploader(backend_url="http://localhost:3001", session=fake_session)
        publisher = VisionMqttPublisher(config=_make_mqtt_config())
        fake_client = FakeMqttClient()
        publisher._client = fake_client  # type: ignore[assignment]
        publisher._connected = True

        pipeline = PredatorAlertPipeline(
            detector=detector,
            tracker=tracker,
            uploader=uploader,
            mqtt_publisher=publisher,
            device_id="cam_01",
            snapshot_dir=None,
        )
        frame = np.zeros((160, 160, 3), dtype=np.uint8)
        for _ in range(3):
            pipeline.process_frame(frame)

        self.assertEqual(pipeline.alerts_triggered, 1)
        self.assertEqual(pipeline.alerts_published, 0)
        self.assertEqual(len(fake_client.published), 0)

    def test_resolve_video_source_handles_webcam_rtsp_and_local_file(self) -> None:
        self.assertEqual(resolve_video_source("0"), (0, True))
        self.assertEqual(resolve_video_source("1"), (1, True))
        self.assertEqual(
            resolve_video_source("rtsp://192.168.1.50:554/stream"),
            ("rtsp://192.168.1.50:554/stream", True),
        )
        self.assertEqual(
            resolve_video_source("samples/birds_sample.mp4"),
            ("samples/birds_sample.mp4", False),
        )

    def test_annotate_and_encode_jpeg_produces_valid_image(self) -> None:
        frame = np.zeros((200, 300, 3), dtype=np.uint8)
        annotated = annotate_predator_frame(
            frame, [PredatorDetection("snake", 0.77, (30.0, 40.0, 200.0, 150.0))]
        )
        jpeg_bytes = encode_frame_jpeg(annotated)
        self.assertTrue(jpeg_bytes.startswith(b"\xff\xd8"))
        self.assertGreater(int(annotated.sum()), 0)

    def test_local_predator_weights_load_and_detect_when_present(self) -> None:
        weights_path = AI_EDGE_DIR / "models" / "predator_best.pt"
        if not weights_path.exists():
            self.skipTest("Local predator_best.pt not present")

        detector = PredatorDetector(str(weights_path), confidence_threshold=0.7)
        self.assertEqual(detector.class_map, {0: "rat", 1: "snake", 2: "owl"})
        blank_frame = np.zeros((320, 320, 3), dtype=np.uint8)
        detections = detector.detect(blank_frame)
        self.assertIsInstance(detections, list)


if __name__ == "__main__":
    unittest.main()
