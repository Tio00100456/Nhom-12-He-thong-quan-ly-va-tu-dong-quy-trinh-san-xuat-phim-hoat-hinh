import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")
load_dotenv(BASE_DIR.parent / ".env")

STORAGE_DIR = BASE_DIR / "storage"
JOBS_DIR = STORAGE_DIR / "jobs"
JOBS_DIR.mkdir(parents=True, exist_ok=True)

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip()

OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "").strip()
OPENAI_MODEL = os.getenv("OPENAI_MODEL", "gpt-4o-mini").strip()

TTS_PROVIDER = os.getenv("TTS_PROVIDER", "edge-tts").strip().lower()
TTS_API_KEY = os.getenv("TTS_API_KEY", "").strip()

VOICE_MAP = {
    "narrator": os.getenv("TTS_VOICE_NARRATOR", "vi-VN-NamMinhNeural"),
    "hero": os.getenv("TTS_VOICE_HERO", "vi-VN-HoaiMyNeural"),
    "companion": os.getenv("TTS_VOICE_RIVAL", "vi-VN-HoaiMyNeural"),
    "mentor": os.getenv("TTS_VOICE_MENTOR", "vi-VN-NamMinhNeural"),
}

DEFAULT_FPS = int(os.getenv("DEFAULT_FPS", "30"))
DEFAULT_WIDTH = int(os.getenv("DEFAULT_WIDTH", "1080"))
DEFAULT_HEIGHT = int(os.getenv("DEFAULT_HEIGHT", "1920"))
FFMPEG_THREADS = int(os.getenv("FFMPEG_THREADS", "4"))

ASPECT_DIMENSIONS = {
    "9:16": (1080, 1920),
    "16:9": (1920, 1080),
    "1:1": (1080, 1080),
}


def get_ffmpeg_path() -> str:
    """Return local bundled ffmpeg binary, imageio-ffmpeg binary, or system ffmpeg."""
    local_bin = BASE_DIR / "bin" / "ffmpeg.exe"
    if local_bin.exists():
        return str(local_bin)
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        return "ffmpeg"
