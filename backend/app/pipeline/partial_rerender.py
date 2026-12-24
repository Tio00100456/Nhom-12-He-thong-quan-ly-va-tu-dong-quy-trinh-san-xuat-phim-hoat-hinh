import asyncio
import time
from pathlib import Path
from typing import Any, Dict, List

from ..config import ASPECT_DIMENSIONS, JOBS_DIR
from ..events import JobBus, registry
from ..models import SceneSpec
from .ai_image_engine import generate_ai_scene_illustration
from .art_engine import (
    apply_papercraft_diecut_effect,
    render_background,
    render_character_sprite,
    render_paper_label_tag,
    render_papercraft_diorama_layers,
)
from .audio_engine import convert_to_pcm_wav_and_measure, synthesize_tts
from .video_engine import (
    assemble_final_video_chunked,
    render_mobile_preview,
    render_scene_clip,
    write_full_bilingual_subtitles,
)


async def rerender_single_scene(
    bus: JobBus,
    scene_id: int,
    updates: Dict[str, Any],
) -> SceneSpec:
    """
    Partial Scene Re-render:
    Regenerates ONLY the targeted scene's 2D background, Edge-TTS audio + lip-sync envelope,
    and single FFmpeg clip, then quickly re-concatenates output_final.mp4 + preview_mobile.mp4
    without discarding any other completed scenes!
    """
    job = bus.job
    target = next((s for s in job.scenes if s.scene_id == scene_id), None)
    if not target:
        raise ValueError(f"Scene {scene_id} not found in job {job.job_id}")

    # Apply user edits to this single scene
    if "dialogue_vi" in updates and updates["dialogue_vi"] is not None:
        target.dialogue_vi = str(updates["dialogue_vi"])
    if "dialogue_en" in updates and updates["dialogue_en"] is not None:
        target.dialogue_en = str(updates["dialogue_en"])
    if "framing_mode" in updates and updates["framing_mode"] in (
        "character_center",
        "character_corner_with_scenery",
        "broll_fullscreen",
    ):
        target.framing_mode = updates["framing_mode"]
    if "character_pose" in updates and updates["character_pose"] in (
        "happy",
        "sad",
        "shocked",
        "talking",
        "determined",
        "thinking",
    ):
        target.character_pose = updates["character_pose"]

    job_dir: Path = JOBS_DIR / job.job_id
    bgs_dir = job_dir / "assets" / "backgrounds"
    chars_dir = job_dir / "assets" / "characters"
    voices_dir = job_dir / "audio" / "voices"
    clips_dir = job_dir / "clips"
    subs_dir = job_dir / "subtitles"

    for d in (bgs_dir, chars_dir, voices_dir, clips_dir, subs_dir):
        d.mkdir(parents=True, exist_ok=True)

    base_w, base_h = ASPECT_DIMENSIONS.get(job.aspect_ratio, (1080, 1920))
    bg_w, bg_h = int(base_w * 1.15), int(base_h * 1.15)

    # 1. Re-draw ONLY this scene's illustration (AI Full-Frame first, fallback to Procedural!)
    bg_path = bgs_dir / f"scene_{scene_id:03d}.png"
    fresh_seed = int(time.time()) % 100000 + scene_id * 31
    ok_ai, _ = await generate_ai_scene_illustration(
        scene_prompt=target.background_prompt,
        style=job.style,
        target_w=bg_w,
        target_h=bg_h,
        seed=fresh_seed,
        output_path=bg_path,
    )
    if ok_ai:
        target.use_ai_fullframe = True
        target.character_url = None
    elif job.style == "papercraft_3d":
        target.use_ai_fullframe = False
        await asyncio.to_thread(
            render_papercraft_diorama_layers,
            target.background_theme,
            bg_w,
            bg_h,
            fresh_seed,
            bgs_dir / f"scene_{scene_id:03d}_far.png",
            bgs_dir / f"scene_{scene_id:03d}_mid.png",
            bgs_dir / f"scene_{scene_id:03d}_fore.png",
            bg_path,
        )
    else:
        target.use_ai_fullframe = False
        await asyncio.to_thread(
            render_background,
            target.background_theme,
            job.style,
            bg_w,
            bg_h,
            fresh_seed,
            bg_path,
        )
    ts_bust = int(time.time())
    target.background_url = f"/media/{job.job_id}/assets/backgrounds/scene_{scene_id:03d}.png?v={ts_bust}"

    # Ensure character sprites for this pose exist
    pose_dir = chars_dir / target.character_id / target.character_pose
    char_prof = next((c for c in job.characters if c.character_id == target.character_id), None)
    palette = char_prof.palette if char_prof else {
        "skin": "#FDE2C8",
        "hair": "#2B2D42",
        "shirt": "#3B82F6",
        "accent": "#FBBF24",
        "eyes": "#1E293B",
    }
    sprite_states: Dict[str, Path] = {}
    for sk, ms, bl in [("m0", 0, False), ("m1", 1, False), ("m2", 2, False), ("blink", 0, True)]:
        sp = pose_dir / f"{sk}.png"
        if not sp.exists():
            await asyncio.to_thread(render_character_sprite, target.character_id, palette, target.character_pose, ms, bl, sp)
        sprite_states[sk] = sp
    target.character_url = f"/media/{job.job_id}/assets/characters/{target.character_id}/{target.character_pose}/m0.png"

    # 2. Re-synthesize ONLY this scene's voice track & 10Hz lip-sync envelope
    raw_mp3 = voices_dir / f"scene_{scene_id:03d}.mp3"
    wav_path = voices_dir / f"scene_{scene_id:03d}.wav"
    audio_file, _ = await synthesize_tts(
        text=target.dialogue_vi,
        character_id=target.character_id,
        emotion=target.voice_emotion,
        output_mp3=raw_mp3,
        fallback_duration=target.duration,
    )
    dur, env = await asyncio.to_thread(convert_to_pcm_wav_and_measure, audio_file, wav_path)
    target.actual_duration = round(max(target.duration, dur + 0.65), 2)
    target.audio_url = f"/media/{job.job_id}/audio/voices/scene_{scene_id:03d}.wav?v={ts_bust}"

    # 3. If clips already exist (video approval or completed stage), re-render ONLY this clip & re-concat!
    clip_out = clips_dir / f"scene_{scene_id:03d}.mp4"
    work_dir = clips_dir / f"work_{scene_id:03d}"
    bgm_wav = job_dir / "audio" / "bgm.wav"

    all_other_clips_exist = all(
        (clips_dir / f"scene_{s.scene_id:03d}.mp4").exists()
        for s in job.scenes
        if s.scene_id != scene_id
    )

    if all_other_clips_exist and bgm_wav.exists():
        label_tag_path = None
        if job.style == "papercraft_3d":
            label_tag_path = job_dir / "assets" / "paper_label_tag.png"
            if not label_tag_path.exists():
                await asyncio.to_thread(render_paper_label_tag, base_w, base_h, label_tag_path)
        await asyncio.to_thread(
            render_scene_clip,
            target,
            bg_path,
            sprite_states,
            wav_path,
            env,
            job.aspect_ratio,
            30,
            work_dir,
            clip_out,
            job.style,
            label_tag_path,
        )
        target.clip_rendered = True

        # Update master subtitles
        await asyncio.to_thread(
            write_full_bilingual_subtitles,
            job.scenes,
            job.aspect_ratio,
            subs_dir / "subtitles_bilingual.ass",
            subs_dir / "subtitles_bilingual.srt",
        )

        # Fast stream-copy re-assembly of existing clips + newly updated clip
        ordered_clips: List[Path] = [clips_dir / f"scene_{s.scene_id:03d}.mp4" for s in job.scenes]
        total_dur = round(sum(s.actual_duration or s.duration for s in job.scenes), 2)
        final_mp4 = job_dir / "output_final.mp4"
        await asyncio.to_thread(assemble_final_video_chunked, ordered_clips, bgm_wav, total_dur, final_mp4, 18)

        mobile_mp4 = job_dir / "preview_mobile.mp4"
        await asyncio.to_thread(render_mobile_preview, final_mp4, mobile_mp4)

        job.final_duration = total_dur
        job.video_url = f"/media/{job.job_id}/output_final.mp4?v={ts_bust}"
        job.preview_mobile_url = f"/media/{job.job_id}/preview_mobile.mp4?v={ts_bust}"
        job.video_specs["duration_sec"] = total_dur
        job.video_specs["size_mb"] = round(final_mp4.stat().st_size / (1024 * 1024), 2)

    bus.persist()
    registry.add_activity(
        "pipeline",
        f"Đã Partial Re-render riêng cảnh #{scene_id}/{len(job.scenes)} cho dự án [{job.job_id}]!",
        job_id=job.job_id,
    )
    await bus.emit("job_updated", {"job": job.model_dump()})
    return target
