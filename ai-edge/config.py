"""Configuration and CLI argument parsing for SwiftletCare AI Vision demo."""

from __future__ import annotations

import argparse
import os
from dataclasses import dataclass
from pathlib import Path
from typing import Optional, Tuple, Union

from dotenv import load_dotenv

DEFAULT_CONFIDENCE_THRESHOLD = 0.25
DEFAULT_MQTT_PORT = 1883
DEFAULT_MQTT_PUBLISH_INTERVAL_SEC = 30
DEFAULT_MODEL_PATH = "yolov8n.pt"
DEFAULT_OUTPUT_PATH = "output/birds_counted.mp4"
DEFAULT_TRACKER_CONFIG = "bytetrack.yaml"
DEFAULT_TIMEZONE = "Asia/Ho_Chi_Minh"
DEFAULT_DAILY_STATE_PATH = "state/daily_count_state.json"

DEFAULT_PREDATOR_MODEL_PATH = "models/predator_best.pt"
DEFAULT_PREDATOR_CONFIDENCE_THRESHOLD = 0.7
DEFAULT_PREDATOR_CONSECUTIVE_FRAMES = 3
DEFAULT_PREDATOR_COOLDOWN_SEC = 20.0
DEFAULT_PREDATOR_FRAME_STRIDE = 1
DEFAULT_MEDIA_UPLOAD_TIMEOUT_SEC = 10.0
DEFAULT_PREDATOR_SNAPSHOT_DIR = "output/alerts"

Point2D = Tuple[int, int]
VideoSource = Union[int, str]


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

    @property
    def vision_alert_topic(self) -> str:
        """Return MQTT alert topic matching docs/contracts.md section 2.4."""
        return (
            f"swiftlet/{self.house_id}/{self.zone_id}/"
            f"{self.device_id}/vision/alert"
        )


@dataclass(frozen=True)
class PredatorAlertConfig:
    """Configuration for predator detection, MinIO upload, and vision/alert."""

    enabled: bool = False
    model_path: str = DEFAULT_PREDATOR_MODEL_PATH
    confidence_threshold: float = DEFAULT_PREDATOR_CONFIDENCE_THRESHOLD
    consecutive_frames: int = DEFAULT_PREDATOR_CONSECUTIVE_FRAMES
    cooldown_sec: float = DEFAULT_PREDATOR_COOLDOWN_SEC
    frame_stride: int = DEFAULT_PREDATOR_FRAME_STRIDE
    backend_url: str = ""
    auth_token: Optional[str] = None
    upload_timeout_sec: float = DEFAULT_MEDIA_UPLOAD_TIMEOUT_SEC
    snapshot_dir: Optional[Path] = None


def resolve_video_source(source: str) -> Tuple[VideoSource, bool]:
    """Resolve VIDEO_SOURCE into an OpenCV capture target and whether it is a live stream.

    Supports:
    - Webcam index strings (e.g., '0', '1') -> (int, True)
    - Network stream URLs (rtsp://, rtsps://, http://, https://) -> (str, True)
    - Local video file paths -> (str, False)
    """
    cleaned = source.strip()
    if cleaned.isdigit():
        return int(cleaned), True
    lowered = cleaned.lower()
    if lowered.startswith(("rtsp://", "rtsps://", "http://", "https://")):
        return cleaned, True
    return cleaned, False


@dataclass(frozen=True)
class AppConfig:
    """Top-level runtime configuration for the AI Vision pipeline."""

    source_path: Path
    output_path: Optional[Path]
    model_path: str
    confidence_threshold: float
    tracker_config: str
    line_start: Optional[Point2D]
    line_end: Optional[Point2D]
    show_window: bool
    mqtt: MqttConfig
    state_path: Path = Path(DEFAULT_DAILY_STATE_PATH)
    timezone: str = DEFAULT_TIMEZONE
    source_raw: str = ""
    predator: PredatorAlertConfig = PredatorAlertConfig()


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
        help=(
            "Input video path, webcam index (e.g. '0'), or IP camera RTSP/HTTP URL "
            "(overrides VIDEO_SOURCE)."
        ),
    )
    parser.add_argument(
        "--output",
        type=str,
        default=None,
        help="Path to save the annotated output video (overrides OUTPUT_VIDEO_PATH).",
    )
    parser.add_argument(
        "--no-save-video",
        action="store_true",
        help="Disable writing annotated output video (useful for live webcam/IP camera).",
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
    parser.add_argument(
        "--enable-predator",
        action="store_true",
        help="Enable predator detection & vision/alert pipeline (overrides PREDATOR_ALERT_ENABLED).",
    )
    parser.add_argument(
        "--predator-model",
        type=str,
        default=None,
        help="Path to trained predator YOLOv8 weights (overrides PREDATOR_MODEL_PATH).",
    )
    parser.add_argument(
        "--predator-conf",
        type=float,
        default=None,
        help="Predator alert confidence threshold in (0, 1] (default: 0.7).",
    )
    parser.add_argument(
        "--backend-url",
        type=str,
        default=None,
        help="SwiftletCare backend base URL for /api/media/upload (overrides BACKEND_URL).",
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
    output_path: Optional[Path] = None if args.no_save_video else Path(output_str)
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

    predator_enabled = (
        args.enable_predator
        or (args.predator_model is not None)
        or _parse_bool(os.getenv("PREDATOR_ALERT_ENABLED"), default=False)
    )
    raw_predator_model = (
        args.predator_model
        or os.getenv("PREDATOR_MODEL_PATH", "").strip()
        or DEFAULT_PREDATOR_MODEL_PATH
    )
    predator_model_candidate = Path(raw_predator_model)
    if not predator_model_candidate.is_absolute() and not predator_model_candidate.exists():
        ai_edge_relative = Path(__file__).resolve().parent / raw_predator_model
        if ai_edge_relative.exists():
            raw_predator_model = str(ai_edge_relative)

    predator_conf = (
        args.predator_conf
        if args.predator_conf is not None
        else _parse_float(
            os.getenv("PREDATOR_CONFIDENCE_THRESHOLD"),
            DEFAULT_PREDATOR_CONFIDENCE_THRESHOLD,
            "PREDATOR_CONFIDENCE_THRESHOLD",
        )
    )
    if not 0.0 < predator_conf <= 1.0:
        raise ValueError(
            f"PREDATOR_CONFIDENCE_THRESHOLD must be in (0, 1], got {predator_conf}."
        )

    predator_consecutive_frames = _parse_int(
        os.getenv("PREDATOR_CONSECUTIVE_FRAMES"),
        DEFAULT_PREDATOR_CONSECUTIVE_FRAMES,
        "PREDATOR_CONSECUTIVE_FRAMES",
    )
    if predator_consecutive_frames < 1:
        raise ValueError("PREDATOR_CONSECUTIVE_FRAMES must be >= 1.")

    predator_cooldown_sec = _parse_float(
        os.getenv("PREDATOR_COOLDOWN_SEC"),
        DEFAULT_PREDATOR_COOLDOWN_SEC,
        "PREDATOR_COOLDOWN_SEC",
    )
    if predator_cooldown_sec < 0.0:
        raise ValueError("PREDATOR_COOLDOWN_SEC must be >= 0.")

    predator_frame_stride = _parse_int(
        os.getenv("PREDATOR_FRAME_STRIDE"),
        DEFAULT_PREDATOR_FRAME_STRIDE,
        "PREDATOR_FRAME_STRIDE",
    )
    if predator_frame_stride < 1:
        raise ValueError("PREDATOR_FRAME_STRIDE must be >= 1.")

    backend_url = (
        args.backend_url
        if args.backend_url is not None
        else os.getenv("BACKEND_URL", "")
    ).strip().rstrip("/")
    backend_auth_token = os.getenv("BACKEND_AUTH_TOKEN", "").strip() or None
    media_upload_timeout_sec = _parse_float(
        os.getenv("MEDIA_UPLOAD_TIMEOUT_SEC"),
        DEFAULT_MEDIA_UPLOAD_TIMEOUT_SEC,
        "MEDIA_UPLOAD_TIMEOUT_SEC",
    )
    if media_upload_timeout_sec <= 0.0:
        raise ValueError("MEDIA_UPLOAD_TIMEOUT_SEC must be positive.")

    snapshot_dir_str = os.getenv("PREDATOR_SNAPSHOT_DIR", "").strip()
    snapshot_dir: Optional[Path] = (
        Path(snapshot_dir_str)
        if snapshot_dir_str
        else (Path(__file__).resolve().parent / DEFAULT_PREDATOR_SNAPSHOT_DIR)
    )

    predator_config = PredatorAlertConfig(
        enabled=predator_enabled,
        model_path=raw_predator_model,
        confidence_threshold=predator_conf,
        consecutive_frames=predator_consecutive_frames,
        cooldown_sec=predator_cooldown_sec,
        frame_stride=predator_frame_stride,
        backend_url=backend_url,
        auth_token=backend_auth_token,
        upload_timeout_sec=media_upload_timeout_sec,
        snapshot_dir=snapshot_dir,
    )

    return AppConfig(
        source_path=Path(source_str),
        output_path=output_path,
        model_path=model_path,
        confidence_threshold=confidence,
        tracker_config=tracker_config,
        line_start=line_start,
        line_end=line_end,
        show_window=args.show,
        mqtt=mqtt_config,
        state_path=state_path,
        timezone=timezone_name,
        source_raw=source_str,
        predator=predator_config,
    )
