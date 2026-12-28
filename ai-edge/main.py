"""CLI entrypoint for SwiftletCare AI Vision bird-counting and predator-alerting."""

from __future__ import annotations

import sys
from typing import Optional

from bird_counter import BirdLineCounter
from config import load_config
from daily_counter import DailyCounterStore
from media_uploader import MediaUploader
from mqtt_publisher import VisionMqttPublisher
from predator_detector import (
    PredatorAlertPipeline,
    PredatorAlertTracker,
    PredatorDetector,
)


def main() -> int:
    try:
        config = load_config()
    except ValueError as exc:
        print(f"[ERROR] Configuration error: {exc}", file=sys.stderr)
        return 2

    daily_counter = DailyCounterStore(
        state_path=config.state_path,
        timezone_name=config.timezone,
    )
    mqtt_publisher = VisionMqttPublisher(config.mqtt, counter=daily_counter)

    predator_pipeline: Optional[PredatorAlertPipeline] = None
    if config.predator.enabled:
        try:
            predator_detector = PredatorDetector(
                model_path=config.predator.model_path,
                confidence_threshold=config.predator.confidence_threshold,
            )
            predator_tracker = PredatorAlertTracker(
                confidence_threshold=config.predator.confidence_threshold,
                consecutive_frames=config.predator.consecutive_frames,
                cooldown_sec=config.predator.cooldown_sec,
            )
            media_uploader = MediaUploader(
                backend_url=config.predator.backend_url,
                timeout_sec=config.predator.upload_timeout_sec,
                auth_token=config.predator.auth_token,
            )
            predator_pipeline = PredatorAlertPipeline(
                detector=predator_detector,
                tracker=predator_tracker,
                uploader=media_uploader,
                mqtt_publisher=mqtt_publisher,
                device_id=config.mqtt.device_id,
                snapshot_dir=config.predator.snapshot_dir,
            )
        except Exception as exc:  # noqa: BLE001
            print(
                f"[ERROR] Failed to initialize predator alert pipeline: {exc}",
                file=sys.stderr,
            )
            return 1

    try:
        counter = BirdLineCounter(
            config=config,
            mqtt_publisher=mqtt_publisher,
            daily_counter=daily_counter,
            predator_pipeline=predator_pipeline,
        )
        summary = counter.process_video()
    except Exception as exc:  # noqa: BLE001
        print(f"[ERROR] AI Vision pipeline failed: {exc}", file=sys.stderr)
        return 1

    print("\n=== SwiftletCare AI Vision Summary ===")
    print(f"Frames processed       : {summary.frames_processed}")
    print(f"Virtual line           : {summary.line_start} -> {summary.line_end}")
    print(f"Birds IN (session)     : {summary.total_in}")
    print(f"Birds OUT (session)    : {summary.total_out}")
    print(f"Total IN today         : {summary.daily_total_in}")
    print(f"Total OUT today        : {summary.daily_total_out}")
    print(
        f"Unique tracking IDs    : {len(summary.unique_tracker_ids)} "
        f"{list(summary.unique_tracker_ids)}"
    )
    print(f"Max ID persistence     : {summary.max_track_persistence_frames} frames")
    print(f"Annotated output video : {summary.output_path}")
    print(f"MQTT count msgs sent   : {summary.mqtt_messages_published}")
    print(f"Predator alerts fired  : {summary.predator_alerts_triggered}")
    print(f"Predator alerts sent   : {summary.predator_alerts_published}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
