import json
import os
from pathlib import Path
from typing import Any, Dict

from .config import (
    GEMINI_API_KEY,
    OPENAI_API_KEY,
    STORAGE_DIR,
)

SETTINGS_FILE: Path = STORAGE_DIR / "settings.json"

DEFAULT_SETTINGS: Dict[str, Any] = {
    "zalo_oa_access_token": os.getenv("ZALO_OA_ACCESS_TOKEN", ""),
    "zalo_webhook_secret": os.getenv("ZALO_WEBHOOK_SECRET", ""),
    "zalo_admin_user_id": os.getenv("ZALO_ADMIN_USER_ID", ""),
    "hf_token": os.getenv("HF_TOKEN", ""),
    "gemini_api_key": GEMINI_API_KEY,
    "openai_api_key": OPENAI_API_KEY,
    "elevenlabs_api_key": os.getenv("ELEVENLABS_API_KEY", ""),
    "tts_provider": os.getenv("TTS_PROVIDER", "edge-tts"),
    "daily_report_time": os.getenv("DAILY_REPORT_TIME", "21:00"),
    "public_studio_url": os.getenv("PUBLIC_STUDIO_URL", "http://127.0.0.1:3000"),
    "auto_notify_zalo": True,
}


class SettingsStore:
    def __init__(self) -> None:
        self._data: Dict[str, Any] = dict(DEFAULT_SETTINGS)
        self.load()

    def load(self) -> None:
        if SETTINGS_FILE.exists():
            try:
                saved = json.loads(SETTINGS_FILE.read_text(encoding="utf-8"))
                if isinstance(saved, dict):
                    self._data.update(saved)
            except Exception:
                pass

    def save(self, updates: Dict[str, Any]) -> Dict[str, Any]:
        for k, v in updates.items():
            if k in DEFAULT_SETTINGS:
                self._data[k] = v
        SETTINGS_FILE.parent.mkdir(parents=True, exist_ok=True)
        SETTINGS_FILE.write_text(
            json.dumps(self._data, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
        return self.get_all()

    def get(self, key: str, default: Any = "") -> Any:
        return self._data.get(key, default)

    def get_all(self) -> Dict[str, Any]:
        return dict(self._data)

    def zalo_connected(self) -> bool:
        token = str(self._data.get("zalo_oa_access_token", "")).strip()
        if ":" in token and len(token) > 20:
            # Zalo Bot Platform (bot-api.zapps.me) works immediately via Long-Polling!
            return True
        return bool(token and str(self._data.get("zalo_admin_user_id", "")).strip())


settings_store = SettingsStore()
