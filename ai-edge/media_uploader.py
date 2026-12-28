"""HTTP multipart image uploader for SwiftletCare Backend/MinIO media API."""

from __future__ import annotations

from typing import Any, Optional

import requests

DEFAULT_MEDIA_UPLOAD_TIMEOUT_SEC = 10.0


class MediaUploader:
    """Uploads annotated predator snapshots to POST {BACKEND_URL}/api/media/upload."""

    def __init__(
        self,
        backend_url: str,
        timeout_sec: float = DEFAULT_MEDIA_UPLOAD_TIMEOUT_SEC,
        auth_token: Optional[str] = None,
        session: Optional[Any] = None,
    ) -> None:
        self._backend_url = backend_url.strip().rstrip("/")
        self._timeout_sec = float(timeout_sec)
        self._auth_token = auth_token.strip() if auth_token else None
        self._session = session or requests.Session()

    @property
    def upload_url(self) -> str:
        if not self._backend_url:
            return ""
        return f"{self._backend_url}/api/media/upload"

    @property
    def is_configured(self) -> bool:
        return bool(self._backend_url)

    def upload_jpeg(
        self,
        jpeg_bytes: bytes,
        filename: str = "predator_alert.jpg",
    ) -> Optional[str]:
        """Upload JPEG bytes via multipart/form-data (field 'file') and return imageUrl.

        Failures never crash the Edge pipeline; errors are logged clearly and None
        is returned so callers do not publish alerts with invalid URLs.
        """
        if not self.is_configured:
            print(
                "[UPLOAD][WARNING] BACKEND_URL is not configured; skipping media upload."
            )
            return None

        if not jpeg_bytes:
            print("[UPLOAD][WARNING] Refusing to upload empty JPEG payload.")
            return None

        headers: dict[str, str] = {}
        if self._auth_token:
            headers["Authorization"] = f"Bearer {self._auth_token}"

        try:
            response = self._session.post(
                self.upload_url,
                files={"file": (filename, jpeg_bytes, "image/jpeg")},
                headers=headers or None,
                timeout=self._timeout_sec,
            )
            if not (200 <= response.status_code < 300):
                body_preview = (response.text or "")[:200]
                print(
                    f"[UPLOAD][WARNING] Media upload to '{self.upload_url}' failed "
                    f"with HTTP {response.status_code}: {body_preview}"
                )
                return None

            payload = response.json()
            image_url = self._extract_image_url(payload)
            if not image_url:
                print(
                    f"[UPLOAD][WARNING] Media upload response from '{self.upload_url}' "
                    f"did not contain a valid 'imageUrl': {payload}"
                )
                return None

            print(f"[UPLOAD] Uploaded snapshot '{filename}' -> {image_url}")
            return image_url
        except Exception as exc:  # noqa: BLE001
            print(
                f"[UPLOAD][WARNING] Failed to upload snapshot '{filename}' to "
                f"'{self.upload_url}': {exc}"
            )
            return None

    @staticmethod
    def _extract_image_url(payload: Any) -> Optional[str]:
        if not isinstance(payload, dict):
            return None
        direct = payload.get("imageUrl")
        if isinstance(direct, str) and direct.strip():
            return direct.strip()
        nested = payload.get("data")
        if isinstance(nested, dict):
            nested_url = nested.get("imageUrl")
            if isinstance(nested_url, str) and nested_url.strip():
                return nested_url.strip()
        return None
