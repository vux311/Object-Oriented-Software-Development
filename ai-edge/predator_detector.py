"""Predator detection (rat, snake, owl), consecutive-frame confirmation, and annotation."""

from __future__ import annotations

import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Sequence, Tuple

import cv2
import numpy as np
from ultralytics import YOLO

VALID_PREDATOR_LABELS = frozenset({"rat", "snake", "owl"})
ALERT_TYPE_PREDATOR = "PREDATOR_DETECTED"
DEFAULT_PREDATOR_CONFIDENCE = 0.7
DEFAULT_CONSECUTIVE_FRAMES = 3
DEFAULT_COOLDOWN_SEC = 20.0

BBoxXYXY = Tuple[float, float, float, float]

# High-contrast BGR colors per predator class for snapshot annotations.
_PREDATOR_COLORS: Dict[str, Tuple[int, int, int]] = {
    "rat": (0, 60, 255),
    "snake": (0, 165, 255),
    "owl": (255, 80, 180),
}


@dataclass(frozen=True)
class PredatorDetection:
    """Single predator detection returned from a frame."""

    label: str
    confidence: float
    bbox: BBoxXYXY


@dataclass(frozen=True)
class ConfirmedPredatorEvent:
    """Confirmed predator alert event after passing consecutive-frame and cooldown checks."""

    label: str
    confidence: float
    detections: Tuple[PredatorDetection, ...]
    consecutive_frames: int


def normalize_predator_label(raw_label: str) -> Optional[str]:
    """Normalize a raw model class name to one of 'rat', 'snake', 'owl' or None."""
    normalized = str(raw_label).strip().lower()
    if normalized in VALID_PREDATOR_LABELS:
        return normalized
    return None


class PredatorAlertTracker:
    """Confirms predator alerts only after N consecutive frames >= confidence threshold.

    Follows docs/coding-rules.md section 3.2 (default: >= 0.7 confidence for 3
    consecutive frames) plus per-label cooldown to avoid spamming MinIO uploads.
    """

    def __init__(
        self,
        confidence_threshold: float = DEFAULT_PREDATOR_CONFIDENCE,
        consecutive_frames: int = DEFAULT_CONSECUTIVE_FRAMES,
        cooldown_sec: float = DEFAULT_COOLDOWN_SEC,
        monotonic_fn: Callable[[], float] = time.monotonic,
    ) -> None:
        if not 0.0 < confidence_threshold <= 1.0:
            raise ValueError(
                f"confidence_threshold must be in (0, 1], got {confidence_threshold}."
            )
        if consecutive_frames < 1:
            raise ValueError(
                f"consecutive_frames must be >= 1, got {consecutive_frames}."
            )
        if cooldown_sec < 0.0:
            raise ValueError(f"cooldown_sec must be >= 0, got {cooldown_sec}.")

        self._confidence_threshold = float(confidence_threshold)
        self._consecutive_frames = int(consecutive_frames)
        self._cooldown_sec = float(cooldown_sec)
        self._monotonic = monotonic_fn

        self._streaks: Dict[str, int] = {label: 0 for label in VALID_PREDATOR_LABELS}
        self._last_alert_monotonic: Dict[str, float] = {}

    @property
    def confidence_threshold(self) -> float:
        return self._confidence_threshold

    @property
    def consecutive_frames(self) -> int:
        return self._consecutive_frames

    @property
    def cooldown_sec(self) -> float:
        return self._cooldown_sec

    def streak_for(self, label: str) -> int:
        normalized = normalize_predator_label(label)
        if normalized is None:
            return 0
        return self._streaks[normalized]

    def update(
        self,
        detections: Sequence[PredatorDetection],
    ) -> List[ConfirmedPredatorEvent]:
        """Process one frame's detections and return any newly confirmed alerts."""
        qualifying_by_label: Dict[str, List[PredatorDetection]] = {}
        for det in detections:
            normalized = normalize_predator_label(det.label)
            if normalized is None:
                continue
            if det.confidence < self._confidence_threshold:
                continue
            qualifying_by_label.setdefault(normalized, []).append(
                PredatorDetection(
                    label=normalized,
                    confidence=float(det.confidence),
                    bbox=det.bbox,
                )
            )

        now = self._monotonic()
        confirmed_events: List[ConfirmedPredatorEvent] = []

        for label in sorted(VALID_PREDATOR_LABELS):
            label_dets = qualifying_by_label.get(label)
            if not label_dets:
                # Streak breaks immediately if the predator is absent or below threshold.
                self._streaks[label] = 0
                continue

            self._streaks[label] += 1
            if self._streaks[label] < self._consecutive_frames:
                continue

            last_alert = self._last_alert_monotonic.get(label)
            if last_alert is not None and (now - last_alert) < self._cooldown_sec:
                continue

            best_confidence = max(det.confidence for det in label_dets)
            self._last_alert_monotonic[label] = now
            confirmed_events.append(
                ConfirmedPredatorEvent(
                    label=label,
                    confidence=best_confidence,
                    detections=tuple(label_dets),
                    consecutive_frames=self._streaks[label],
                )
            )

        return confirmed_events


def annotate_predator_frame(
    frame: np.ndarray,
    detections: Sequence[PredatorDetection],
) -> np.ndarray:
    """Draw predator bounding boxes, labels, and confidences onto a copy of frame."""
    annotated = frame.copy()
    height, width = annotated.shape[:2]

    for det in detections:
        x1, y1, x2, y2 = det.bbox
        ix1 = max(0, min(width - 1, int(round(x1))))
        iy1 = max(0, min(height - 1, int(round(y1))))
        ix2 = max(0, min(width - 1, int(round(x2))))
        iy2 = max(0, min(height - 1, int(round(y2))))

        color = _PREDATOR_COLORS.get(det.label, (0, 0, 255))
        cv2.rectangle(annotated, (ix1, iy1), (ix2, iy2), color, 2)

        text = f"{det.label} {det.confidence:.2f}"
        (text_w, text_h), baseline = cv2.getTextSize(
            text, cv2.FONT_HERSHEY_SIMPLEX, 0.6, 2
        )
        banner_top = max(0, iy1 - text_h - baseline - 6)
        banner_bottom = max(text_h + baseline + 6, iy1)
        banner_right = min(width - 1, ix1 + text_w + 8)

        cv2.rectangle(
            annotated,
            (ix1, banner_top),
            (banner_right, banner_bottom),
            color,
            -1,
        )
        cv2.putText(
            annotated,
            text,
            (ix1 + 4, banner_bottom - baseline - 3),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.6,
            (255, 255, 255),
            2,
            cv2.LINE_AA,
        )

    return annotated


def encode_frame_jpeg(frame: np.ndarray, quality: int = 85) -> bytes:
    """Encode an OpenCV BGR frame into JPEG bytes."""
    ok, buffer = cv2.imencode(
        ".jpg",
        frame,
        [int(cv2.IMWRITE_JPEG_QUALITY), int(quality)],
    )
    if not ok:
        raise RuntimeError("Failed to encode predator alert snapshot to JPEG.")
    return buffer.tobytes()


class PredatorDetector:
    """Runs YOLOv8 inference for swiftlet predators (rat, snake, owl)."""

    def __init__(
        self,
        model_path: str,
        confidence_threshold: float = DEFAULT_PREDATOR_CONFIDENCE,
    ) -> None:
        self._model_path = model_path
        self._confidence_threshold = float(confidence_threshold)
        self._model = YOLO(model_path)
        self._class_id_to_label = self._resolve_predator_classes(self._model.names)
        if not self._class_id_to_label:
            raise RuntimeError(
                f"Predator model '{model_path}' does not contain any valid classes "
                f"from {sorted(VALID_PREDATOR_LABELS)}. Found: {self._model.names}"
            )

    @property
    def class_map(self) -> Dict[int, str]:
        return dict(self._class_id_to_label)

    @staticmethod
    def _resolve_predator_classes(names: object) -> Dict[int, str]:
        mapping: Dict[int, str] = {}
        if isinstance(names, dict):
            items = names.items()
        elif isinstance(names, (list, tuple)):
            items = enumerate(names)
        else:
            return mapping

        for class_id, class_name in items:
            normalized = normalize_predator_label(str(class_name))
            if normalized is not None:
                mapping[int(class_id)] = normalized
        return mapping

    def detect(self, frame: np.ndarray) -> List[PredatorDetection]:
        """Run inference on a single BGR frame and return valid predator detections."""
        results = self._model.predict(
            source=frame,
            conf=self._confidence_threshold,
            classes=list(self._class_id_to_label.keys()),
            verbose=False,
        )
        if not results:
            return []

        boxes = results[0].boxes
        if boxes is None or len(boxes) == 0:
            return []

        xyxy_arr = boxes.xyxy.cpu().numpy()
        conf_arr = boxes.conf.cpu().numpy()
        cls_arr = boxes.cls.int().cpu().numpy()

        detections: List[PredatorDetection] = []
        for bbox, conf, cls_id in zip(xyxy_arr, conf_arr, cls_arr):
            label = self._class_id_to_label.get(int(cls_id))
            if label is None:
                continue
            detections.append(
                PredatorDetection(
                    label=label,
                    confidence=float(conf),
                    bbox=(
                        float(bbox[0]),
                        float(bbox[1]),
                        float(bbox[2]),
                        float(bbox[3]),
                    ),
                )
            )
        return detections


class PredatorAlertPipeline:
    """Coordinates predator detection, 3-frame confirmation, JPEG upload, and MQTT alert."""

    def __init__(
        self,
        detector: Any,
        tracker: PredatorAlertTracker,
        uploader: Any,
        mqtt_publisher: Any,
        device_id: str,
        snapshot_dir: Optional[Path] = None,
        time_fn: Callable[[], float] = time.time,
    ) -> None:
        self._detector = detector
        self._tracker = tracker
        self._uploader = uploader
        self._mqtt_publisher = mqtt_publisher
        self._device_id = device_id
        self._snapshot_dir = snapshot_dir
        self._time = time_fn
        self._alerts_triggered: int = 0
        self._alerts_published: int = 0

    @property
    def alerts_triggered(self) -> int:
        return self._alerts_triggered

    @property
    def alerts_published(self) -> int:
        return self._alerts_published

    def process_frame(self, frame: np.ndarray) -> List[PredatorDetection]:
        """Run predator inference on one frame and trigger upload+MQTT for confirmed alerts."""
        detections = self._detector.detect(frame)
        confirmed_events = self._tracker.update(detections)

        for event in confirmed_events:
            self._alerts_triggered += 1
            timestamp_sec = int(self._time())
            filename = f"{self._device_id}_{event.label}_{timestamp_sec}.jpg"

            alert_frame = annotate_predator_frame(frame, event.detections)
            jpeg_bytes = encode_frame_jpeg(alert_frame)

            if self._snapshot_dir is not None:
                try:
                    self._snapshot_dir.mkdir(parents=True, exist_ok=True)
                    (self._snapshot_dir / filename).write_bytes(jpeg_bytes)
                except Exception as exc:  # noqa: BLE001
                    print(
                        f"[ALERT][WARNING] Failed to save local alert snapshot "
                        f"'{filename}': {exc}"
                    )

            print(
                f"[ALERT] Confirmed predator '{event.label}' "
                f"(conf={event.confidence:.2f}, frames={event.consecutive_frames}). "
                "Uploading snapshot..."
            )
            image_url = self._uploader.upload_jpeg(jpeg_bytes, filename=filename)
            if not image_url:
                print(
                    f"[ALERT][WARNING] Skipping MQTT vision/alert for '{event.label}' "
                    "because media upload did not return an imageUrl."
                )
                continue

            if self._mqtt_publisher.publish_predator_alert(
                label=event.label,
                confidence=event.confidence,
                image_url=image_url,
                timestamp_sec=timestamp_sec,
            ):
                self._alerts_published += 1

        return detections
