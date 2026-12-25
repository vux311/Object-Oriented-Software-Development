"""Configuration and CLI argument parsing for SwiftletCare AI Vision demo."""

from __future__ import annotations

import argparse
import os
from dataclasses import dataclass
from pathlib import Path
from typing import Optional, Tuple

from dotenv import load_dotenv

DEFAULT_CONFIDENCE_THRESHOLD = 0.25
DEFAULT_MQTT_PORT = 1883
DEFAULT_MQTT_PUBLISH_INTERVAL_SEC = 30
DEFAULT_MODEL_PATH = "yolov8n.pt"
DEFAULT_OUTPUT_PATH = "output/birds_counted.mp4"
DEFAULT_TRACKER_CONFIG = "bytetrack.yaml"
DEFAULT_TIMEZONE = "Asia/Ho_Chi_Minh"
DEFAULT_DAILY_STATE_PATH = "state/daily_count_state.json"

Point2D = Tuple[int, int]


@dataclass(frozen=True)
class MqttConfig:
    """MQTT connection and topic settings loaded from environment variables."""

    enabled: bool
    broker_host: str
    broker_port: int
    username: Optional[str]
    password: Optional[str]
    use_tls: bool
    house_id: str
    zone_id: str
    device_id: str
    client_id: str
    publish_interval_sec: int

    @property
    def vision_count_topic(self) -> str:
        """Return MQTT topic matching docs/contracts.md section 2.4."""
        return (
            f"swiftlet/{self.house_id}/{self.zone_id}/"
            f"{self.device_id}/vision/count"
        )


@dataclass(frozen=True)
class AppConfig:
    """Top-level runtime configuration for the bird-counting demo."""

    source_path: Path
    output_path: Path
    model_path: str
    confidence_threshold: float
    tracker_config: str
    line_start: Optional[Point2D]
    line_end: Optional[Point2D]
    show_window: bool
    mqtt: MqttConfig
    state_path: Path = Path(DEFAULT_DAILY_STATE_PATH)
    timezone: str = DEFAULT_TIMEZONE


def _parse_bool(value: Optional[str], default: bool = False) -> bool:
    if value is None or value.strip() == "":
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def _parse_int(value: Optional[str], default: int, field_name: str) -> int:
    if value is None or value.strip() == "":
        return default
    try:
        return int(value.strip())
    except ValueError as exc:
        raise ValueError(f"Invalid integer for {field_name}: '{value}'") from exc


def _parse_float(value: Optional[str], default: float, field_name: str) -> float:
    if value is None or value.strip() == "":
        return default
    try:
        return float(value.strip())
    except ValueError as exc:
        raise ValueError(f"Invalid float for {field_name}: '{value}'") from exc


def parse_point(value: Optional[str], field_name: str) -> Optional[Point2D]:
    """Parse a 'x,y' pixel coordinate string into a tuple of ints."""
    if value is None or value.strip() == "":
        return None
    parts = [part.strip() for part in value.split(",")]
    if len(parts) != 2:
        raise ValueError(
            f"Invalid coordinate for {field_name}: '{value}'. Expected format 'x,y'."
        )
    try:
        return int(parts[0]), int(parts[1])
    except ValueError as exc:
        raise ValueError(
            f"Coordinate values for {field_name} must be integers: '{value}'."
        ) from exc


def build_arg_parser() -> argparse.ArgumentParser:
    """Build CLI argument parser for the bird-counting script."""
    parser = argparse.ArgumentParser(
        description=(
            "SwiftletCare [SW-3] AI Vision demo: detect, track, and count birds "
            "crossing a virtual line using YOLOv8 + Supervision + OpenCV."
        )
    )
    parser.add_argument(
        "--source",
        type=str,
        default=None,
        help="Path to the input local video file (overrides VIDEO_SOURCE).",
    )
    parser.add_argument(
        "--output",
        type=str,
        default=None,
        help="Path to save the annotated output video (overrides OUTPUT_VIDEO_PATH).",
    )
    parser.add_argument(
        "--model",
        type=str,
        default=None,
        help="Pretrained YOLO weights path or name (default: yolov8n.pt).",
    )
    parser.add_argument(
        "--conf",
        type=float,
        default=None,
        help="Detection confidence threshold between 0 and 1 (default: 0.25).",
    )
    parser.add_argument(
        "--tracker",
        type=str,
        default=None,
        help="Ultralytics tracker config file (default: bytetrack.yaml).",
    )
    parser.add_argument(
        "--line-start",
        type=str,
        default=None,
        help="Virtual line start point in pixels as 'x,y' (e.g., '320,0').",
    )
    parser.add_argument(
        "--line-end",
        type=str,
        default=None,
        help="Virtual line end point in pixels as 'x,y' (e.g., '320,480').",
    )
    parser.add_argument(
        "--show",
        action="store_true",
        help="Display live annotated frames in an OpenCV window while processing.",
    )
    parser.add_argument(
        "--enable-mqtt",
        action="store_true",
        help="Force-enable MQTT publishing (overrides MQTT_ENABLED=false).",
    )
    parser.add_argument(
        "--env-file",
        type=str,
        default=None,
        help="Optional path to a .env file (defaults to ai-edge/.env if present).",
    )
    parser.add_argument(
        "--state-file",
        type=str,
        default=None,
        help=(
            "Path to persistent daily counter JSON state "
            "(overrides DAILY_STATE_PATH, default: ai-edge/state/daily_count_state.json)."
        ),
    )
    return parser


def load_config(argv: Optional[list[str]] = None) -> AppConfig:
    """Load configuration from .env, environment variables, and CLI flags."""
    parser = build_arg_parser()
    args = parser.parse_args(argv)

    # Load .env from explicit path or local ai-edge/.env without overriding shell env vars.
    env_path = (
        Path(args.env_file)
        if args.env_file
        else Path(__file__).resolve().parent / ".env"
    )
    if env_path.exists():
        load_dotenv(dotenv_path=env_path, override=False)

    source_str = args.source or os.getenv("VIDEO_SOURCE", "").strip()
    if not source_str:
        raise ValueError(
            "Input video path is required. Pass --source <path> or set VIDEO_SOURCE in .env."
        )

    output_str = (
        args.output
        or os.getenv("OUTPUT_VIDEO_PATH", "").strip()
        or DEFAULT_OUTPUT_PATH
    )
    model_path = (
        args.model
        or os.getenv("MODEL_PATH", "").strip()
        or DEFAULT_MODEL_PATH
    )
    confidence = (
        args.conf
        if args.conf is not None
        else _parse_float(
            os.getenv("CONFIDENCE_THRESHOLD"),
            DEFAULT_CONFIDENCE_THRESHOLD,
            "CONFIDENCE_THRESHOLD",
        )
    )
    if not 0.0 < confidence <= 1.0:
        raise ValueError(
            f"Confidence threshold must be in (0, 1], got {confidence}."
        )

    tracker_config = (
        args.tracker
        or os.getenv("TRACKER_CONFIG", "").strip()
        or DEFAULT_TRACKER_CONFIG
    )

    line_start = parse_point(
        args.line_start if args.line_start is not None else os.getenv("LINE_START"),
        "LINE_START / --line-start",
    )
    line_end = parse_point(
        args.line_end if args.line_end is not None else os.getenv("LINE_END"),
        "LINE_END / --line-end",
    )
    if (line_start is None) != (line_end is None):
        raise ValueError(
            "Both --line-start and --line-end (or LINE_START and LINE_END) must be set together."
        )

    house_id = os.getenv("HOUSE_ID", "house_01").strip() or "house_01"
    zone_id = os.getenv("ZONE_ID", "zone_floor1").strip() or "zone_floor1"
    device_id = os.getenv("DEVICE_ID", "cam_01").strip() or "cam_01"

    mqtt_enabled = args.enable_mqtt or _parse_bool(
        os.getenv("MQTT_ENABLED"), default=False
    )
    mqtt_host = os.getenv("MQTT_BROKER_HOST", "").strip()
    mqtt_port = _parse_int(
        os.getenv("MQTT_BROKER_PORT"), DEFAULT_MQTT_PORT, "MQTT_BROKER_PORT"
    )
    mqtt_username = os.getenv("MQTT_USERNAME", "").strip() or None
    mqtt_password = os.getenv("MQTT_PASSWORD", "").strip() or None
    mqtt_use_tls = _parse_bool(os.getenv("MQTT_USE_TLS"), default=False)
    mqtt_interval = _parse_int(
        os.getenv("MQTT_PUBLISH_INTERVAL_SEC"),
        DEFAULT_MQTT_PUBLISH_INTERVAL_SEC,
        "MQTT_PUBLISH_INTERVAL_SEC",
    )
    if mqtt_interval <= 0:
        raise ValueError("MQTT_PUBLISH_INTERVAL_SEC must be a positive integer.")

    default_client_id = f"swiftletcare-ai-edge-{device_id}"
    mqtt_client_id = os.getenv("MQTT_CLIENT_ID", "").strip() or default_client_id

    mqtt_config = MqttConfig(
        enabled=mqtt_enabled,
        broker_host=mqtt_host,
        broker_port=mqtt_port,
        username=mqtt_username,
        password=mqtt_password,
        use_tls=mqtt_use_tls,
        house_id=house_id,
        zone_id=zone_id,
        device_id=device_id,
        client_id=mqtt_client_id,
        publish_interval_sec=mqtt_interval,
    )

    default_state_path = Path(__file__).resolve().parent / DEFAULT_DAILY_STATE_PATH
    state_path_str = args.state_file or os.getenv("DAILY_STATE_PATH", "").strip()
    state_path = Path(state_path_str) if state_path_str else default_state_path
    timezone_name = os.getenv("TIMEZONE", "").strip() or DEFAULT_TIMEZONE

    return AppConfig(
        source_path=Path(source_str),
        output_path=Path(output_str),
        model_path=model_path,
        confidence_threshold=confidence,
        tracker_config=tracker_config,
        line_start=line_start,
        line_end=line_end,
        show_window=args.show,
        mqtt=mqtt_config,
        state_path=state_path,
        timezone=timezone_name,
    )
