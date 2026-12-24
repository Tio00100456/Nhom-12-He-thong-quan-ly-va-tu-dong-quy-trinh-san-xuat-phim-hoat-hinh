import json
import time
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional

from .config import STORAGE_DIR

SERIES_FILE: Path = STORAGE_DIR / "series_bible.json"

DEFAULT_SERIES: List[Dict[str, Any]] = [
    {
        "series_id": "series_default",
        "name": "Hành Trình Kỳ Diệu (Mặc định)",
        "description": "Bộ nhân vật chuẩn cho các câu chuyện phiêu lưu, bí ẩn và cảm xúc.",
        "created_at": 1734700000.0,
        "characters": [
            {
                "character_id": "minh",
                "name": "Minh",
                "role": "Nhân vật chính (Hero)",
                "voice": "vi-VN-NamMinhNeural",
                "rate": "+2%",
                "pitch": "+4Hz",
                "palette": {"skin": "#FDE4CC", "hair": "#3E2723", "shirt": "#D97706", "accent": "#FEF3C7", "eyes": "#23170E"},
            },
            {
                "character_id": "linh",
                "name": "Linh",
                "role": "Bạn đồng hành (Companion)",
                "voice": "vi-VN-HoaiMyNeural",
                "rate": "+4%",
                "pitch": "+6Hz",
                "palette": {"skin": "#FFE7D4", "hair": "#6D2849", "shirt": "#E11D48", "accent": "#FDE68A", "eyes": "#3B1D2E"},
            },
            {
                "character_id": "bac_hung",
                "name": "Bác Hùng",
                "role": "Người dẫn đường (Mentor)",
                "voice": "vi-VN-NamMinhNeural",
                "rate": "-7%",
                "pitch": "-14Hz",
                "palette": {"skin": "#F2CCA8", "hair": "#94A3B8", "shirt": "#0F766E", "accent": "#FBBF24", "eyes": "#1E293B"},
            },
        ],
    }
]


class SeriesBibleStore:
    def __init__(self) -> None:
        self._series: List[Dict[str, Any]] = []
        self.load()

    def load(self) -> None:
        if SERIES_FILE.exists():
            try:
                data = json.loads(SERIES_FILE.read_text(encoding="utf-8"))
                if isinstance(data, list) and data:
                    self._series = data
                    return
            except Exception:
                pass
        self._series = list(DEFAULT_SERIES)
        self.save()

    def save(self) -> None:
        SERIES_FILE.parent.mkdir(parents=True, exist_ok=True)
        SERIES_FILE.write_text(
            json.dumps(self._series, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )

    def list_all(self) -> List[Dict[str, Any]]:
        return list(self._series)

    def get(self, series_id: str) -> Optional[Dict[str, Any]]:
        return next((s for s in self._series if s["series_id"] == series_id), None)

    def create(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        sid = f"series_{uuid.uuid4().hex[:6]}"
        item = {
            "series_id": sid,
            "name": str(payload.get("name", "Series Mới")).strip() or "Series Mới",
            "description": str(payload.get("description", "")).strip(),
            "created_at": time.time(),
            "characters": payload.get("characters") or DEFAULT_SERIES[0]["characters"],
        }
        self._series.insert(0, item)
        self.save()
        return item

    def delete(self, series_id: str) -> bool:
        if series_id == "series_default":
            return False
        before = len(self._series)
        self._series = [s for s in self._series if s["series_id"] != series_id]
        if len(self._series) != before:
            self.save()
            return True
        return False


series_store = SeriesBibleStore()
