"""Core bird detection, Ultralytics tracking, and Supervision line-counting pipeline."""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass
from pathlib import Path
from typing import Optional, Tuple

import cv2
import numpy as np
import supervision as sv
from ultralytics import YOLO

from config import AppConfig, Point2D, resolve_video_source
from daily_counter import DailyCounterStore
from mqtt_publisher import VisionMqttPublisher
from predator_detector import (
    PredatorAlertPipeline,
    PredatorDetection,
    annotate_predator_frame,
)

TARGET_CLASS_NAME = "bird"
DEFAULT_FPS = 25.0


@dataclass(frozen=True)
class ProcessingSummary:
    """Summary metrics produced after processing a video."""

    frames_processed: int
    total_in: int
    total_out: int
    unique_tracker_ids: Tuple[int, ...]
    max_track_persistence_frames: int
    line_start: Point2D
    line_end: Point2D
    output_path: Optional[Path]
    mqtt_messages_published: int
    daily_total_in: int = 0
    daily_total_out: int = 0
    predator_alerts_triggered: int = 0
    predator_alerts_published: int = 0


def resolve_class_id(model: YOLO, target_class_name: str = TARGET_CLASS_NAME) -> int:
    """Find the numeric class ID for target_class_name using model.names."""
    names = model.names
    target_lower = target_class_name.strip().lower()

    if isinstance(names, dict):
        for class_id, class_name in names.items():
            if str(class_name).strip().lower() == target_lower:
                return int(class_id)
    elif isinstance(names, (list, tuple)):
        for class_id, class_name in enumerate(names):
            if str(class_name).strip().lower() == target_lower:
                return int(class_id)

    raise RuntimeError(
        f"Class '{target_class_name}' was not found in model.names."
    )


def _clamp_point(point: Point2D, width: int, height: int) -> Point2D:
    x = max(0, min(width - 1, point[0]))
    y = max(0, min(height - 1, point[1]))
    return x, y


def _draw_counter_hud(
    frame: np.ndarray,
    in_count: int,
    out_count: int,
    active_birds: int,
    frame_idx: int,
) -> np.ndarray:
    """Draw a high-contrast IN/OUT counter overlay in the top-left corner."""
    overlay = frame.copy()
    cv2.rectangle(overlay, (12, 12), (275, 118), (20, 20, 20), -1)
    cv2.addWeighted(overlay, 0.72, frame, 0.28, 0, frame)
    cv2.rectangle(frame, (12, 12), (275, 118), (200, 200, 200), 1)

    cv2.putText(
        frame,
        f"IN: {in_count}   OUT: {out_count}",
        (24, 44),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.75,
        (80, 255, 120),
        2,
        cv2.LINE_AA,
    )
    cv2.putText(
        frame,
        f"Active birds: {active_birds}",
        (24, 74),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.55,
        (240, 240, 240),
        1,
        cv2.LINE_AA,
    )
    cv2.putText(
        frame,
        f"Frame: {frame_idx}",
        (24, 100),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.5,
        (180, 220, 255),
        1,
        cv2.LINE_AA,
    )
    return frame


class BirdLineCounter:
    """Detects and tracks birds across frames and counts virtual-line crossings."""

    def __init__(
        self,
        config: AppConfig,
        mqtt_publisher: VisionMqttPublisher,
        daily_counter: Optional[DailyCounterStore] = None,
        predator_pipeline: Optional[PredatorAlertPipeline] = None,
    ) -> None:
        self._config = config
        self._mqtt_publisher = mqtt_publisher
        self._daily_counter = daily_counter or mqtt_publisher.counter
        self._predator_pipeline = predator_pipeline
        self._model = YOLO(config.model_path)
        self._bird_class_id = resolve_class_id(self._model, TARGET_CLASS_NAME)

    @property
    def bird_class_id(self) -> int:
        return self._bird_class_id

    def process_video(self) -> ProcessingSummary:
        """Run bird counting, optional predator alerting, annotation, and MQTT publishing."""
        source_raw = self._config.source_raw or str(self._config.source_path)
        capture_source, is_live_stream = resolve_video_source(source_raw)
        if not is_live_stream and not Path(str(capture_source)).exists():
            raise FileNotFoundError(f"Input video not found: {capture_source}")

        cap = cv2.VideoCapture(capture_source)
        if not cap.isOpened():
            raise RuntimeError(f"Failed to open video/camera source: {capture_source}")

        writer = None
        frame_idx = 0
        track_frame_counts: Counter[int] = Counter()
        last_predator_detections: list[PredatorDetection] = []

        try:
            width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
            height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
            fps = float(cap.get(cv2.CAP_PROP_FPS))
            if fps <= 0 or np.isnan(fps):
                fps = DEFAULT_FPS

            if width <= 0 or height <= 0:
                raise RuntimeError(
                    f"Invalid video dimensions ({width}x{height}) for {capture_source}"
                )

            # Default virtual line divides the frame vertically at its horizontal center.
            if self._config.line_start and self._config.line_end:
                line_start = _clamp_point(self._config.line_start, width, height)
                line_end = _clamp_point(self._config.line_end, width, height)
            else:
                line_start = (width // 2, 0)
                line_end = (width // 2, height - 1)

            output_path = self._config.output_path
            if output_path is not None:
                output_path.parent.mkdir(parents=True, exist_ok=True)
                fourcc = cv2.VideoWriter_fourcc(*"mp4v")
                writer = cv2.VideoWriter(str(output_path), fourcc, fps, (width, height))
                if not writer.isOpened():
                    raise RuntimeError(
                        f"Failed to create output video writer: {output_path}"
                    )

            line_zone = sv.LineZone(
                start=sv.Point(x=line_start[0], y=line_start[1]),
                end=sv.Point(x=line_end[0], y=line_end[1]),
            )
            box_annotator = sv.BoxAnnotator(thickness=2)
            label_annotator = sv.LabelAnnotator(text_scale=0.55, text_thickness=1)
            line_annotator = sv.LineZoneAnnotator(
                thickness=2,
                text_thickness=2,
                text_scale=0.6,
            )

            print(
                f"[AI] Model: {self._config.model_path} | "
                f"Target class: '{TARGET_CLASS_NAME}' (id={self._bird_class_id})"
            )
            print(
                f"[AI] Source: {capture_source} ({width}x{height} @ {fps:.2f} FPS) "
                f"-> {output_path if output_path is not None else 'no video file output'}"
            )
            print(f"[AI] Virtual line: {line_start} -> {line_end}")
            if self._predator_pipeline is not None:
                print(
                    f"[AI] Predator alert enabled: model={self._config.predator.model_path} | "
                    f"conf>={self._config.predator.confidence_threshold} | "
                    f"frames={self._config.predator.consecutive_frames} | "
                    f"cooldown={self._config.predator.cooldown_sec}s | "
                    f"stride={self._config.predator.frame_stride}"
                )

            self._mqtt_publisher.connect()
            prev_line_in = 0
            prev_line_out = 0

            while True:
                ok, frame = cap.read()
                if not ok:
                    break
                frame_idx += 1

                results = self._model.track(
                    source=frame,
                    persist=True,
                    classes=[self._bird_class_id],
                    conf=self._config.confidence_threshold,
                    tracker=self._config.tracker_config,
                    verbose=False,
                )
                result = results[0]

                detections = sv.Detections.from_ultralytics(result)
                # Ensure tracker_id is present when Ultralytics returned track IDs.
                if (
                    detections.tracker_id is None
                    and result.boxes is not None
                    and result.boxes.id is not None
                ):
                    detections.tracker_id = result.boxes.id.int().cpu().numpy()

                if detections.tracker_id is not None and len(detections) > 0:
                    valid_mask = np.array(
                        [tid is not None for tid in detections.tracker_id],
                        dtype=bool,
                    )
                    tracked_detections = detections[valid_mask]
                else:
                    tracked_detections = sv.Detections.empty()

                if (
                    tracked_detections.tracker_id is not None
                    and len(tracked_detections) > 0
                ):
                    for tid in tracked_detections.tracker_id:
                        track_frame_counts[int(tid)] += 1
                    line_zone.trigger(detections=tracked_detections)

                labels = []
                if (
                    tracked_detections.tracker_id is not None
                    and len(tracked_detections) > 0
                ):
                    confidences = (
                        tracked_detections.confidence
                        if tracked_detections.confidence is not None
                        else [0.0] * len(tracked_detections)
                    )
                    for tid, conf in zip(tracked_detections.tracker_id, confidences):
                        labels.append(f"bird #{int(tid)} {float(conf):.2f}")

                annotated = box_annotator.annotate(
                    scene=frame.copy(),
                    detections=tracked_detections,
                )
                annotated = label_annotator.annotate(
                    scene=annotated,
                    detections=tracked_detections,
                    labels=labels,
                )
                annotated = line_annotator.annotate(
                    frame=annotated,
                    line_counter=line_zone,
                )
                delta_in = max(0, line_zone.in_count - prev_line_in)
                delta_out = max(0, line_zone.out_count - prev_line_out)
                prev_line_in = line_zone.in_count
                prev_line_out = line_zone.out_count

                if self._daily_counter is not None:
                    snapshot = self._daily_counter.record(
                        delta_in=delta_in,
                        delta_out=delta_out,
                    )
                    display_in = snapshot.total_in_today
                    display_out = snapshot.total_out_today
                else:
                    display_in = line_zone.in_count
                    display_out = line_zone.out_count

                annotated = _draw_counter_hud(
                    frame=annotated,
                    in_count=display_in,
                    out_count=display_out,
                    active_birds=len(tracked_detections),
                    frame_idx=frame_idx,
                )

                if self._predator_pipeline is not None:
                    stride = max(1, self._config.predator.frame_stride)
                    if (frame_idx - 1) % stride == 0:
                        last_predator_detections = self._predator_pipeline.process_frame(
                            frame
                        )
                    if last_predator_detections:
                        annotated = annotate_predator_frame(
                            annotated, last_predator_detections
                        )

                if writer is not None:
                    writer.write(annotated)
                if self._daily_counter is not None:
                    self._mqtt_publisher.maybe_publish()
                else:
                    self._mqtt_publisher.maybe_publish(
                        total_in=line_zone.in_count,
                        total_out=line_zone.out_count,
                    )

                if self._config.show_window:
                    cv2.imshow("SwiftletCare AI Vision - Bird Counter", annotated)
                    key = cv2.waitKey(1) & 0xFF
                    if key in (ord("q"), 27):
                        print("[AI] Stopped early by user key press.")
                        break

            # Flush final counts if connected and any count changed or nothing was sent yet.
            if self._mqtt_publisher.is_connected:
                if self._daily_counter is not None:
                    self._mqtt_publisher.maybe_publish(
                        force=self._mqtt_publisher.published_messages == 0,
                    )
                else:
                    self._mqtt_publisher.maybe_publish(
                        total_in=line_zone.in_count,
                        total_out=line_zone.out_count,
                        force=self._mqtt_publisher.published_messages == 0,
                    )

            final_daily_in = (
                self._daily_counter.snapshot().total_in_today
                if self._daily_counter is not None
                else line_zone.in_count
            )
            final_daily_out = (
                self._daily_counter.snapshot().total_out_today
                if self._daily_counter is not None
                else line_zone.out_count
            )

            max_persistence = max(track_frame_counts.values(), default=0)
            return ProcessingSummary(
                frames_processed=frame_idx,
                total_in=line_zone.in_count,
                total_out=line_zone.out_count,
                unique_tracker_ids=tuple(sorted(track_frame_counts.keys())),
                max_track_persistence_frames=max_persistence,
                line_start=line_start,
                line_end=line_end,
                output_path=output_path,
                mqtt_messages_published=self._mqtt_publisher.published_messages,
                daily_total_in=final_daily_in,
                daily_total_out=final_daily_out,
                predator_alerts_triggered=(
                    self._predator_pipeline.alerts_triggered
                    if self._predator_pipeline is not None
                    else 0
                ),
                predator_alerts_published=(
                    self._predator_pipeline.alerts_published
                    if self._predator_pipeline is not None
                    else 0
                ),
            )
        finally:
            cap.release()
            if writer is not None:
                writer.release()
            if self._config.show_window:
                cv2.destroyAllWindows()
            self._mqtt_publisher.close()
