import math
import os
import subprocess
import sys
from pathlib import Path
from typing import Dict, List, Optional

from ..config import ASPECT_DIMENSIONS, BASE_DIR, get_ffmpeg_path
from ..models import ProductionRequest, SceneSpec
from .video_engine import write_scene_ass


def _escape_ffmpeg_path(p: Path) -> str:
    return str(p.resolve()).replace("\\", "/").replace(":", "\\:")

KIT_ROOT = Path(__file__).resolve().parent.parent / "papercraft_kit"
CAPTURE_SCRIPT = KIT_ROOT / "scripts" / "capture.py"
KIT_ASSETS = KIT_ROOT / "assets"


def _path_x(z: float) -> float:
    """Matches pathX(z) in papercraft_kit/assets/templates/popup-3d/scene.js."""
    return 6.0 + z * 0.7 + math.sin(z * 0.13 + 1.0) * 2.4 + math.sin(z * 0.21 + 0.4) * 2.8


def _build_route_waypoints(total_dur: float) -> str:
    """
    Build continuous walkable waypoints along the winding paper road (village -> bridge -> meadow -> village).
    Keeps hero moving smoothly for the entire 1-3 min video duration without ever getting stuck.
    """
    # One full scenic leg along the road inside walkArea (z: +3 -> -21 -> +5)
    leg_z = [0.0, -4.0, -8.5, -13.0, -17.5, -20.5, -16.0, -10.5, -5.0, 0.5, 4.5]
    # Hero walks ~2.6 units/sec; pick enough waypoints so the walk never finishes early
    pts: List[str] = []
    cycles = max(1, int(math.ceil(total_dur / 26.0)))
    for _ in range(cycles):
        for z in leg_z:
            pts.append(f"{_path_x(z):.2f},{z:.2f}")
    return ";".join(pts)


def render_papercraft_3d_master(
    req: ProductionRequest,
    total_dur: float,
    out_dir: Path,
) -> Optional[Path]:
    """
    Render a continuous 3D Pop-Up Paper Book master MP4 via the real xikhar/papercraft Three.js kit
    (Chrome WebCodecs GPU capture -> H.264 MP4, zero watermark, zero AI image API needed).
    """
    if not CAPTURE_SCRIPT.exists() or not KIT_ASSETS.exists():
        return None

    size_map = {"9:16": "reel", "16:9": "1080p", "1:1": "square"}
    size_arg = size_map.get(req.aspect_ratio, "reel")
    mood_map = {
        "modern_fable": "golden",
        "healing_philosophy": "golden",
        "urban_mystery": "dusk",
        "humanist_scifi": "dusk",
        "human_scifi": "dusk",
        "hidden_history": "golden",
    }
    mood = mood_map.get(req.genre, "golden")
    theme = req.genre if req.genre in mood_map else "modern_fable"
    fps = max(24, min(30, int(req.fps or 30)))
    clip_sec = max(8.0, round(total_dur + 1.0, 2))
    waypoints = _build_route_waypoints(clip_sec)

    out_dir.mkdir(parents=True, exist_ok=True)
    shot_arg = f"stage_master:route={clip_sec:.2f},{fps},3.2;{waypoints}"
    page_arg = f"templates/popup-3d/index.html?theme={theme}&mood={mood}&film={clip_sec:.1f}"

    env = os.environ.copy()
    ffmpeg_dir = str(Path(get_ffmpeg_path()).resolve().parent)
    env["PATH"] = ffmpeg_dir + os.pathsep + env.get("PATH", "")

    cmd = [
        sys.executable,
        str(CAPTURE_SCRIPT),
        str(KIT_ASSETS),
        shot_arg,
        "--page",
        page_arg,
        "--size",
        size_arg,
        "--out",
        str(out_dir),
    ]
    res = subprocess.run(
        cmd,
        env=env,
        capture_output=True,
        text=True,
        timeout=max(240, int(clip_sec * 6)),
    )
    master_mp4 = out_dir / "stage_master.mp4"
    if master_mp4.exists() and master_mp4.stat().st_size > 20_000:
        return master_mp4
    # Fallback: if WebCodecs route exited non-zero because hero hadn't reached the final waypoint yet,
    # check whether the MP4 was still written cleanly; otherwise return None.
    print("[Papercraft3D] capture.py failed:", (res.stdout + "\n" + res.stderr)[-600:])
    return None


def slice_papercraft_scene_clip(
    master_mp4: Path,
    start_sec: float,
    scene: SceneSpec,
    voice_wav: Path,
    aspect_ratio: str,
    fps: int,
    work_dir: Path,
    out_clip: Path,
    thumb_png: Path,
    label_tag_path: Optional[Path] = None,
) -> Path:
    """
    Slice exact [start_sec, start_sec + duration] from the 3D Pop-Up Paper Book master video,
    burn crisp bilingual subtitles (with paper-label tag if available), mux Edge-TTS narration,
    and save a Storyboard PNG frame.
    """
    ffmpeg = get_ffmpeg_path()
    work_dir.mkdir(parents=True, exist_ok=True)
    out_clip.parent.mkdir(parents=True, exist_ok=True)
    thumb_png.parent.mkdir(parents=True, exist_ok=True)

    dur = float(scene.actual_duration or scene.duration)
    out_w, out_h = ASPECT_DIMENSIONS.get(aspect_ratio, (1080, 1920))

    use_tag = bool(label_tag_path and label_tag_path.exists())
    # Relative name + cwd=work_dir avoids Windows drive-colon escaping issues in the ass filter (same as render_scene_clip)
    write_scene_ass(scene, dur, aspect_ratio, work_dir / "sub.ass", papercraft_label=use_tag)
    ass_escaped = "sub.ass"

    # 1. Extract crisp Storyboard thumbnail directly from the 3D Pop-Up frame
    subprocess.run(
        [
            ffmpeg, "-y",
            "-ss", f"{max(0.0, start_sec + dur * 0.35):.3f}",
            "-i", str(master_mp4),
            "-vframes", "1",
            "-q:v", "2",
            str(thumb_png),
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        check=False,
    )

    # 2. Slice video + burn paper-label tag & bilingual ASS subtitles + mux scene narration audio
    if use_tag:
        fc = (
            f"[0:v]scale={out_w}:{out_h}:flags=lanczos,fps={fps}[base];"
            f"[base][2:v]overlay=0:0:shortest=1,ass='{ass_escaped}'[vout]"
        )
        cmd = [
            ffmpeg, "-y",
            "-ss", f"{max(0.0, start_sec):.3f}",
            "-t", f"{dur:.3f}",
            "-i", str(master_mp4),
            "-i", str(voice_wav),
            "-loop", "1", "-t", f"{dur:.3f}", "-i", str(label_tag_path),
            "-filter_complex", fc,
            "-map", "[vout]",
            "-map", "1:a:0",
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-ac", "2",
            "-t", f"{dur:.3f}",
            str(out_clip),
        ]
    else:
        cmd = [
            ffmpeg, "-y",
            "-ss", f"{max(0.0, start_sec):.3f}",
            "-t", f"{dur:.3f}",
            "-i", str(master_mp4),
            "-i", str(voice_wav),
            "-vf", f"scale={out_w}:{out_h}:flags=lanczos,fps={fps},ass='{ass_escaped}'",
            "-map", "0:v:0",
            "-map", "1:a:0",
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-ac", "2",
            "-t", f"{dur:.3f}",
            str(out_clip),
        ]

    res = subprocess.run(cmd, capture_output=True, text=True, cwd=str(work_dir))
    if res.returncode != 0:
        raise RuntimeError(f"FFmpeg 3D papercraft slice failed (scene {scene.scene_id}): {res.stderr[-400:]}")
    return out_clip
