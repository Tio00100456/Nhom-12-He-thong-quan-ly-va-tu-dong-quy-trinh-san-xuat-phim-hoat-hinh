import asyncio
import shutil
from pathlib import Path
from typing import Dict, List

from ..config import ASPECT_DIMENSIONS
from ..events import JobBus
from ..models import CharacterProfile, ProductionRequest, SceneSpec
from ..pipeline.ai_image_engine import generate_ai_scene_illustration
from ..pipeline.papercraft_stage_engine import CAPTURE_SCRIPT
from ..pipeline.art_engine import (
    apply_papercraft_diecut_effect,
    render_background,
    render_character_sprite,
    render_papercraft_diorama_layers,
)

ALL_POSES = ["happy", "sad", "shocked", "talking", "determined", "thinking"]


async def run_art_designer(
    bus: JobBus,
    req: ProductionRequest,
    job_dir: Path,
    characters: List[CharacterProfile],
    scenes: List[SceneSpec],
) -> Dict[str, Dict[str, Dict[str, Path]]]:
    """
    Agent 2 — Art Director Agent (Cinema AI Illustration Engine):
    1. Generates cinema-quality full-frame AI illustrations for scenes concurrently via
       Hugging Face FLUX (if HF_TOKEN set) or Pollinations.ai Free AI (zero API key required!).
    2. Characters are naturally rendered INSIDE the AI illustration (no geometric Pillow overlays!).
    3. Automatically falls back to 3-Layer Papercraft / 2D Pillow sprites only if completely offline.
    """
    assets_dir = job_dir / "assets"
    chars_dir = assets_dir / "characters"
    bgs_dir = assets_dir / "backgrounds"
    chars_dir.mkdir(parents=True, exist_ok=True)
    bgs_dir.mkdir(parents=True, exist_ok=True)

    is_papercraft = req.style == "papercraft_3d"
    base_w, base_h = ASPECT_DIMENSIONS.get(req.aspect_ratio, (1080, 1920))
    bg_w = int(base_w * 1.15)
    bg_h = int(base_h * 1.15)
    total_scenes = len(scenes)

    # Fast-path: real 3D Pop-Up Paper Book Engine (xikhar/papercraft Three.js kit) — skip blurry 2D AI images!
    if is_papercraft and CAPTURE_SCRIPT.exists():
        import importlib.util
        if importlib.util.find_spec("playwright") is not None:
            await bus.update_agent(
                "art_designer",
                status="working",
                progress=40.0,
                thought=f"Đang dựng sân khấu Papercraft 3D Pop-Up ({req.genre}) cho {total_scenes} cảnh...",
                log="Kích hoạt Papercraft 3D Pop-Up Diorama Engine (Three.js + giấy bìa màu nước, không dùng ảnh 2D mờ).",
                overall_progress=26.0,
            )
            for s in scenes:
                s.use_ai_fullframe = True
                s.character_url = None
            await bus.emit("characters_ready", {"characters": [c.model_dump() for c in characters]})
            await bus.update_agent(
                "art_designer",
                status="done",
                progress=100.0,
                thought=f"Sẵn sàng sân khấu Papercraft 3D Pop-Up ({total_scenes} cảnh, bóng đổ & nhân vật giấy 3D)!",
                log=f"Hoàn tất thiết kế thế giới Papercraft 3D Pop-Up ({req.genre}) — chuyển sang thu âm & quay phim 3D.",
                output_summary={
                    "style": "papercraft_3d_popup",
                    "engine": "xikhar/papercraft Three.js 3D Pop-Up Book",
                    "scenes_prepared": total_scenes,
                    "resolution": f"{base_w}x{base_h}",
                },
                overall_progress=36.0,
            )
            return {}

    await bus.update_agent(
        "art_designer",
        status="working",
        progress=5.0,
        thought=f"Đang khởi tạo AI Họa sĩ tạo tranh minh họa điện ảnh ({req.style}) cho {total_scenes} phân cảnh...",
        log=f"Bắt đầu sinh tranh AI Full-Frame ({req.style}, {bg_w}×{bg_h}) qua Hugging Face / Pollinations AI.",
        overall_progress=18.0,
    )

    # Polite concurrency (2) avoids Pollinations FLUX rate-limit fallbacks
    unique_ai_budget = min(total_scenes, 32)
    sem = asyncio.Semaphore(2)
    ai_success = 0
    offline_fallback = 0
    completed = 0
    providers_used: set[str] = set()

    # Keep consistent seed base per story so AI visual style stays cohesive!
    story_seed = abs(hash(req.topic)) % 100000

    async def generate_one_scene(idx: int, scene: SceneSpec) -> None:
        nonlocal ai_success, offline_fallback, completed
        bg_path = bgs_dir / f"scene_{scene.scene_id:03d}.png"

        if idx < unique_ai_budget:
            async with sem:
                # Combine scene.background_prompt + English dialogue so the illustration matches BOTH setting & action!
                rich_prompt = f"{scene.background_prompt}. Scene moment: {scene.dialogue_en}"
                ok, provider = await generate_ai_scene_illustration(
                    scene_prompt=rich_prompt,
                    style=req.style,
                    target_w=bg_w,
                    target_h=bg_h,
                    seed=story_seed + scene.scene_id * 17,
                    output_path=bg_path,
                )
            if ok:
                ai_success += 1
                providers_used.add(provider)
                scene.use_ai_fullframe = True
                scene.background_url = f"/media/{bus.job.job_id}/assets/backgrounds/scene_{scene.scene_id:03d}.png"
                scene.character_url = None
            else:
                offline_fallback += 1
                scene.use_ai_fullframe = False
                if is_papercraft:
                    await asyncio.to_thread(
                        render_papercraft_diorama_layers,
                        scene.background_theme,
                        bg_w,
                        bg_h,
                        scene.scene_id * 137 + len(req.topic),
                        bgs_dir / f"scene_{scene.scene_id:03d}_far.png",
                        bgs_dir / f"scene_{scene.scene_id:03d}_mid.png",
                        bgs_dir / f"scene_{scene.scene_id:03d}_fore.png",
                        bg_path,
                    )
                else:
                    await asyncio.to_thread(
                        render_background,
                        scene.background_theme,
                        req.style,
                        bg_w,
                        bg_h,
                        scene.scene_id * 137 + len(req.topic),
                        bg_path,
                    )
                scene.background_url = f"/media/{bus.job.job_id}/assets/backgrounds/scene_{scene.scene_id:03d}.png"
        else:
            # Map long-video scene cleanly to its corresponding generated beat image
            donor_idx = int((idx / total_scenes) * unique_ai_budget)
            donor_scene = scenes[donor_idx]
            donor_path = bgs_dir / f"scene_{donor_scene.scene_id:03d}.png"
            if donor_path.exists():
                await asyncio.to_thread(shutil.copyfile, donor_path, bg_path)
            scene.use_ai_fullframe = donor_scene.use_ai_fullframe
            scene.background_url = f"/media/{bus.job.job_id}/assets/backgrounds/scene_{scene.scene_id:03d}.png"
            scene.character_url = None if scene.use_ai_fullframe else donor_scene.character_url

        completed += 1
        if completed % 2 == 0 or completed == total_scenes:
            pct = 8.0 + (completed / total_scenes) * 86.0
            await bus.update_agent(
                "art_designer",
                progress=pct,
                thought=f"Đang vẽ tranh minh họa AI phân cảnh {completed}/{total_scenes} ({req.style})...",
                overall_progress=18.0 + (pct / 100.0) * 18.0,
            )
            await bus.emit("scenes_batch", {"scenes": [s.model_dump() for s in scenes]})

    # Run first batch of unique AI illustrations concurrently, then any overflow scenes
    await asyncio.gather(*(generate_one_scene(i, scenes[i]) for i in range(unique_ai_budget)))
    if total_scenes > unique_ai_budget:
        await asyncio.gather(
            *(generate_one_scene(i, scenes[i]) for i in range(unique_ai_budget, total_scenes))
        )

    # Only generate Pillow character sprites if any scene fell back to offline mode
    sprite_map: Dict[str, Dict[str, Dict[str, Path]]] = {}
    if offline_fallback > 0:
        for char in characters:
            sprite_map[char.character_id] = {}
            for pose in ALL_POSES:
                pose_dir = chars_dir / char.character_id / pose
                pose_dir.mkdir(parents=True, exist_ok=True)
                states = {}
                for sk, ms, bl in [("m0", 0, False), ("m1", 1, False), ("m2", 2, False), ("blink", 0, True)]:
                    out_p = pose_dir / f"{sk}.png"
                    await asyncio.to_thread(render_character_sprite, char.character_id, char.palette, pose, ms, bl, out_p)
                    if is_papercraft:
                        await asyncio.to_thread(apply_papercraft_diecut_effect, out_p, 15)
                    states[sk] = out_p
                sprite_map[char.character_id][pose] = states
                char.expressions[pose] = f"/media/{bus.job.job_id}/assets/characters/{char.character_id}/{pose}/m0.png"
        for s in scenes:
            if not s.use_ai_fullframe:
                s.character_url = f"/media/{bus.job.job_id}/assets/characters/{s.character_id}/{s.character_pose}/m0.png"
    else:
        # Use AI scene portraits as character cards in Inspector!
        for c in characters:
            matching = [s for s in scenes if s.character_id == c.character_id and s.background_url]
            if matching:
                c.expressions["story_still"] = matching[0].background_url  # type: ignore[assignment]

    await bus.emit("characters_ready", {"characters": [c.model_dump() for c in characters]})

    provider_label = ", ".join(sorted(providers_used)) if providers_used else "procedural_offline"
    await bus.update_agent(
        "art_designer",
        status="done",
        progress=100.0,
        thought=f"Hoàn tất {total_scenes} khung hình tranh AI điện ảnh ({provider_label})!",
        log=f"Đã vẽ {ai_success} tranh AI full-frame ({provider_label}), fallback offline: {offline_fallback}.",
        output_summary={
            "style": req.style,
            "ai_fullframe_count": ai_success,
            "offline_fallback_count": offline_fallback,
            "providers": list(providers_used),
            "resolution": f"{bg_w}x{bg_h}",
        },
        overall_progress=36.0,
    )
    return sprite_map
