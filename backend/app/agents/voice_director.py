import asyncio
from pathlib import Path
from typing import Dict, List

from ..events import JobBus
from ..models import ProductionRequest, SceneSpec
from ..pipeline.audio_engine import (
    convert_to_pcm_wav_and_measure,
    generate_mood_segmented_bgm_wav,
    synthesize_tts,
)


async def run_voice_director(
    bus: JobBus,
    req: ProductionRequest,
    job_dir: Path,
    scenes: List[SceneSpec],
) -> tuple[Dict[int, Path], Dict[int, List[float]], Path]:
    """
    Agent 3 — Voice & Audio Director:
    1. Generates character-specific Vietnamese TTS voiceovers concurrently via Edge-TTS (with offline fallback).
    2. Normalizes each voice track to PCM WAV, measures exact duration, and extracts 10Hz lip-sync envelopes.
    3. Synthesizes style-matched procedural BGM track ready for FFmpeg auto-ducking.
    """
    audio_dir = job_dir / "audio"
    voices_dir = audio_dir / "voices"
    voices_dir.mkdir(parents=True, exist_ok=True)

    total = len(scenes)
    await bus.update_agent(
        "voice_director",
        status="working",
        progress=5.0,
        thought=f"Đang khởi tạo phòng thu lồng tiếng cho {total} phân cảnh (Edge-TTS)...",
        log=f"Bắt đầu tổng hợp giọng đọc phân vai (Minh, Linh, Bác Hùng) cho {total} câu thoại.",
        overall_progress=38.0,
    )

    sem = asyncio.Semaphore(2)
    voice_wavs: Dict[int, Path] = {}
    envelopes: Dict[int, List[float]] = {}
    edge_success_count = 0
    completed = 0

    async def process_scene(scene: SceneSpec) -> None:
        nonlocal edge_success_count, completed
        async with sem:
            await asyncio.sleep(0.22)
            raw_mp3 = voices_dir / f"scene_{scene.scene_id:03d}.mp3"
            wav_path = voices_dir / f"scene_{scene.scene_id:03d}.wav"
            audio_file, used_edge = await synthesize_tts(
                text=scene.dialogue_vi,
                character_id=scene.character_id,
                emotion=scene.voice_emotion,
                output_mp3=raw_mp3,
                fallback_duration=scene.duration,
            )
            if used_edge:
                edge_success_count += 1

            dur, env = await asyncio.to_thread(
                convert_to_pcm_wav_and_measure, audio_file, wav_path, scene.sfx
            )
            voice_wavs[scene.scene_id] = wav_path
            envelopes[scene.scene_id] = env

            # Keep scene duration synced to real voice audio + natural breathing pause (0.65s)
            scene.actual_duration = round(max(scene.duration, dur + 0.65), 2)
            scene.audio_url = f"/media/{bus.job.job_id}/audio/voices/scene_{scene.scene_id:03d}.wav"

            completed += 1
            if completed % 3 == 0 or completed == total:
                pct = 5.0 + (completed / total) * 80.0
                await bus.update_agent(
                    "voice_director",
                    progress=pct,
                    thought=f"Đang tạo giọng thoại '{scene.character_name}' phân cảnh {completed}/{total}...",
                    overall_progress=38.0 + (pct / 100.0) * 18.0,
                )
                await bus.emit("scenes_batch", {"scenes": [s.model_dump() for s in scenes]})

    await asyncio.gather(*(process_scene(s) for s in scenes))

    # Synthesize BGM matching total actual duration
    total_dur = sum(s.actual_duration or s.duration for s in scenes)
    await bus.update_agent(
        "voice_director",
        progress=90.0,
        thought=f"Đang phối nhạc nền BGM ({req.style}, {round(total_dur, 1)}s) & chuẩn bị auto-ducking...",
        log=f"Hoàn tất {total} file giọng thoại ({edge_success_count}/{total} dùng Edge-TTS Neural). Đang tạo nhạc nền BGM...",
        overall_progress=54.0,
    )

    bgm_path = audio_dir / "bgm.wav"
    mood_segments = [(s.bgm_mood, float(s.actual_duration or s.duration)) for s in scenes]
    await asyncio.to_thread(generate_mood_segmented_bgm_wav, mood_segments, bgm_path)
    bus.job.bgm_url = f"/media/{bus.job.job_id}/audio/bgm.wav"

    await bus.update_agent(
        "voice_director",
        status="done",
        progress=100.0,
        thought=f"Hoàn tất âm thanh {total} cảnh + nhạc nền BGM ({round(total_dur, 1)}s)!",
        log=f"BGM & {total} track lồng tiếng sẵn sàng bàn giao cho Animator Agent.",
        output_summary={
            "voices_count": total,
            "edge_tts_used": edge_success_count,
            "fallback_used": total - edge_success_count,
            "total_audio_duration": round(total_dur, 1),
            "bgm_style": req.style,
        },
        overall_progress=56.0,
    )
    return voice_wavs, envelopes, bgm_path
