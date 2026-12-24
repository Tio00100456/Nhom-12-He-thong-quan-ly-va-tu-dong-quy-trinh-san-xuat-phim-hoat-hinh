import asyncio
from pathlib import Path
from typing import Dict, List

from ..config import ASPECT_DIMENSIONS
from ..events import JobBus
from ..models import ProductionRequest, SceneSpec
from ..pipeline.art_engine import render_paper_label_tag
from ..pipeline.papercraft_stage_engine import (
    render_papercraft_3d_master,
    slice_papercraft_scene_clip,
)
from ..pipeline.video_engine import render_scene_clip, write_full_bilingual_subtitles


async def run_animator(
    bus: JobBus,
    req: ProductionRequest,
    job_dir: Path,
    scenes: List[SceneSpec],
    sprite_map: Dict[str, Dict[str, Dict[str, Path]]],
    voice_wavs: Dict[int, Path],
    envelopes: Dict[int, List[float]],
) -> List[Path]:
    """
    Agent 4 — Animator & Subtitle Agent:
    1. Generates master bilingual subtitles (.ass & .srt).
    2. Renders each scene at 1080x1920 @ 30fps in parallel worker slots with:
       - Ken Burns camera motion
       - Real audio-envelope lip-sync + eye blinking + breathing bob
       - Burned-in bilingual Vietnamese/English subtitles
    """
    clips_dir = job_dir / "clips"
    subs_dir = job_dir / "subtitles"
    clips_dir.mkdir(parents=True, exist_ok=True)
    subs_dir.mkdir(parents=True, exist_ok=True)

    # Ensure total duration stays closely aligned with target_duration (1-3 min: 60-180s)
    min_bound = max(55.0, req.target_duration - 10.0)
    max_bound = min(190.0, req.target_duration + 12.0)
    total_dur = sum(s.actual_duration or s.duration for s in scenes)
    if total_dur < min_bound:
        deficit = (min_bound + 4.0) - total_dur
        add_per_scene = deficit / max(1, len(scenes))
        for s in scenes:
            s.actual_duration = round((s.actual_duration or s.duration) + add_per_scene, 2)
    elif total_dur > max_bound:
        scale = (max_bound - 4.0) / total_dur
        for s in scenes:
            s.actual_duration = round(max(3.8, (s.actual_duration or s.duration) * scale), 2)

    await bus.update_agent(
        "animator",
        status="working",
        progress=4.0,
        thought="Đang xuất file phụ đề song ngữ (.ass / .srt) & đồng bộ khẩu hình...",
        log=f"Khởi tạo bộ dựng hoạt hình {req.aspect_ratio} @ {req.fps}fps cho {len(scenes)} phân cảnh.",
        overall_progress=58.0,
    )

    ass_master = subs_dir / "subtitles_bilingual.ass"
    srt_master = subs_dir / "subtitles_bilingual.srt"
    await asyncio.to_thread(write_full_bilingual_subtitles, scenes, req.aspect_ratio, ass_master, srt_master)
    bus.job.subtitle_url = f"/media/{bus.job.job_id}/subtitles/subtitles_bilingual.srt"

    # Render raised Paper Label Tag overlay for Papercraft 3D mode
    label_tag_path = None
    if req.style == "papercraft_3d":
        out_w, out_h = ASPECT_DIMENSIONS.get(req.aspect_ratio, (1080, 1920))
        label_tag_path = job_dir / "assets" / "paper_label_tag.png"
        await asyncio.to_thread(render_paper_label_tag, out_w, out_h, label_tag_path)

    total = len(scenes)
    # Try real 3D Pop-Up Paper Book Master Capture first for papercraft_3d!
    master_3d_mp4 = None
    if req.style == "papercraft_3d":
        actual_total_dur = round(sum(float(s.actual_duration or s.duration) for s in scenes), 2)
        await bus.update_agent(
            "animator",
            progress=10.0,
            thought=f"Đang quay sân khấu Papercraft 3D Pop-Up ({actual_total_dur:.0f}s, Chrome WebCodecs GPU)...",
            log=f"Chạy Papercraft 3D Pop-Up Engine quay liên tục {actual_total_dur:.1f}s (nhân vật giấy đi bộ, nhà gấp 3D, cây bìa cắt chéo).",
            overall_progress=62.0,
        )
        master_3d_mp4 = await asyncio.to_thread(
            render_papercraft_3d_master,
            req,
            actual_total_dur,
            job_dir / "papercraft_3d",
        )

    # Precompute cumulative start times for exact slicing from the continuous 3D Pop-Up master
    scene_starts: Dict[int, float] = {}
    cursor_t = 0.0
    for s in scenes:
        scene_starts[s.scene_id] = cursor_t
        cursor_t += float(s.actual_duration or s.duration)

    # Render 3 scenes in parallel to saturate CPU cleanly without memory spikes
    sem = asyncio.Semaphore(3)
    clip_paths_map: Dict[int, Path] = {}
    completed = 0

    async def animate_one(scene: SceneSpec) -> None:
        nonlocal completed
        async with sem:
            bg_path = job_dir / "assets" / "backgrounds" / f"scene_{scene.scene_id:03d}.png"
            sprites = sprite_map.get(scene.character_id, {}).get(scene.character_pose, {})
            voice_wav = voice_wavs[scene.scene_id]
            env = envelopes[scene.scene_id]
            work_dir = clips_dir / f"work_{scene.scene_id:03d}"
            out_clip = clips_dir / f"scene_{scene.scene_id:03d}.mp4"

            if master_3d_mp4 is not None:
                await asyncio.to_thread(
                    slice_papercraft_scene_clip,
                    master_3d_mp4,
                    scene_starts[scene.scene_id],
                    scene,
                    voice_wav,
                    req.aspect_ratio,
                    req.fps,
                    work_dir,
                    out_clip,
                    bg_path,
                    label_tag_path,
                )
                scene.background_url = f"/media/{bus.job.job_id}/assets/backgrounds/scene_{scene.scene_id:03d}.png"
            else:
                await asyncio.to_thread(
                    render_scene_clip,
                    scene,
                    bg_path,
                    sprites,
                    voice_wav,
                    env,
                    req.aspect_ratio,
                    req.fps,
                    work_dir,
                    out_clip,
                    req.style,
                    label_tag_path,
                )
            clip_paths_map[scene.scene_id] = out_clip
            scene.clip_rendered = True
            completed += 1

            pct = 28.0 + (completed / total) * 72.0 if master_3d_mp4 else 8.0 + (completed / total) * 92.0
            await bus.update_agent(
                "animator",
                progress=pct,
                thought=f"Đang dựng cảnh {completed}/{total} ({'3D Pop-Up Paper + phụ đề' if master_3d_mp4 else scene.camera_motion})...",
                overall_progress=58.0 + (pct / 100.0) * 30.0,
            )
            if completed % 3 == 0 or completed == total:
                await bus.emit("scenes_batch", {"scenes": [s.model_dump() for s in scenes]})

    await asyncio.gather(*(animate_one(s) for s in scenes))

    ordered_clips = [clip_paths_map[s.scene_id] for s in scenes]
    await bus.update_agent(
        "animator",
        status="done",
        progress=100.0,
        thought=f"Hoàn tất dựng hình & khớp khẩu hình toàn bộ {total} phân cảnh Full HD!",
        log=f"Đã xuất {total} đoạn phim 1080×1920 @ {req.fps}fps kèm phụ đề song ngữ Việt–Anh.",
        output_summary={
            "clips_rendered": total,
            "fps": req.fps,
            "aspect_ratio": req.aspect_ratio,
            "subtitle_formats": ["ASS", "SRT"],
            "lipsync_hz": 10,
        },
        overall_progress=88.0,
    )
    return ordered_clips
