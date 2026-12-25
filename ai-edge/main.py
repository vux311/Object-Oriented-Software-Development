"""CLI entrypoint for SwiftletCare [SW-3] AI Vision bird-counting demo."""

from __future__ import annotations

import sys

from bird_counter import BirdLineCounter
from config import load_config
from daily_counter import DailyCounterStore
from mqtt_publisher import VisionMqttPublisher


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
    try:
        counter = BirdLineCounter(
            config=config,
            mqtt_publisher=mqtt_publisher,
            daily_counter=daily_counter,
        )
        summary = counter.process_video()
    except Exception as exc:  # noqa: BLE001
        print(f"[ERROR] Bird counting pipeline failed: {exc}", file=sys.stderr)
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
    print(f"MQTT messages sent     : {summary.mqtt_messages_published}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
