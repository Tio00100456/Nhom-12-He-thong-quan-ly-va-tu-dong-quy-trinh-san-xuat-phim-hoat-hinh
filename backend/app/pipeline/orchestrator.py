import asyncio
import time
import traceback
from pathlib import Path

from ..agents.animator import run_animator
from ..agents.art_designer import run_art_designer
from ..agents.render_qa import run_render_qa
from ..agents.showrunner import run_showrunner
from ..agents.voice_director import run_voice_director
from ..config import JOBS_DIR
from ..events import JobBus, JobCancelledError, registry
from ..models import ProductionRequest
from ..settings_store import settings_store
from ..zalo_bot.service import zalo_bot


async def run_production_pipeline(bus: JobBus, req: ProductionRequest) -> None:
    """Orchestrate the 5-Agent pipeline with Pause/Cancel, Approval Gates & Zalo alerts."""
    job_dir: Path = JOBS_DIR / bus.job.job_id
    job_dir.mkdir(parents=True, exist_ok=True)
    bus.job.status = "running"
    bus.persist()

    try:
        # 0. Executive Boardroom Strategy Meeting (CEO Thân Thành Đạt, VP Đỗ Đặng Thành + 4 Dept Leads)
        bus.job.is_meeting = True
        bus.persist()
        mins = round(req.target_duration / 60.0, 1)
        registry.add_activity(
            "pipeline",
            f"Giám đốc Thân Thành Đạt, PGĐ Đỗ Đặng Thành & 4 Trưởng phòng đang họp chiến lược tại Phòng Họp 3D cho video {mins} phút [{bus.job.job_id}]!",
            job_id=bus.job.job_id,
        )
        await bus.emit("job_updated", {"job": bus.job.model_dump()})
        await asyncio.sleep(5.5 if req.target_duration >= 300 else 4.2)
        await bus.check_controls()
        bus.job.is_meeting = False
        bus.persist()
        await bus.emit("job_updated", {"job": bus.job.model_dump()})

        # 1. Showrunner / Scriptwriter Agent (Phòng Nội Dung & Kịch Bản)
        characters, scenes = await run_showrunner(bus, req)
        bus.persist()

        # --- HUMAN-IN-THE-LOOP APPROVAL GATE 1: SCRIPT ---
        if req.require_approval:
            bus.job.status = "awaiting_script_approval"
            bus.job.active_agent = None
            bus.persist()
            studio_url = settings_store.get("public_studio_url", "http://127.0.0.1:3000")
            registry.add_activity(
                "approval",
                f"Dự án [{bus.job.job_id}] đang chờ phê duyệt Kịch bản ({len(scenes)} cảnh).",
                job_id=bus.job.job_id,
            )
            await bus.emit("job_updated", {"job": bus.job.model_dump()})
            if settings_store.get("auto_notify_zalo", True):
                await zalo_bot.send_to_admin(
                    f"📝 CẦN PHÊ DUYỆT KỊCH BẢN!\n"
                    f"• Mã dự án: {bus.job.job_id}\n"
                    f"• Chủ đề: {bus.job.topic}\n"
                    f"• Số phân cảnh: {len(scenes)} cảnh ({round(req.target_duration/60, 1)} phút)\n"
                    f"• Xem & sửa lời thoại: {studio_url}\n"
                    f"👉 Hoặc nhắn /duyet {bus.job.job_id} ngay tại đây để tiếp tục vẽ & render!"
                )
            await bus.script_approval_event.wait()
            await bus.check_controls()
            # Re-read scenes in case user edited dialogue during approval!
            scenes = bus.job.scenes
            bus.job.status = "running"
            bus.persist()
            await bus.emit("job_updated", {"job": bus.job.model_dump()})

        await bus.trigger_handoff("showrunner", "art_designer", f"Kịch bản {len(scenes)} cảnh JSON")

        # 2. Art & Character Designer Agent (Phòng Mỹ Thuật & Tạo Hình)
        sprite_map = await run_art_designer(bus, req, job_dir, characters, scenes)
        bus.persist()
        await bus.trigger_handoff("art_designer", "voice_director", f"{len(scenes)} bối cảnh & 3 nhân vật")

        # 3. Voice & Audio Director Agent (Phòng Âm Thanh & Lồng Tiếng)
        voice_wavs, envelopes, bgm_path = await run_voice_director(bus, req, job_dir, scenes)
        bus.persist()
        await bus.trigger_handoff("voice_director", "animator", f"{len(scenes)} track TTS + BGM")

        # 4. Animator & Subtitle Agent (Phòng Dựng Phim & Hậu Kỳ)
        clip_paths = await run_animator(bus, req, job_dir, scenes, sprite_map, voice_wavs, envelopes)
        bus.persist()
        await bus.trigger_handoff("animator", "render_qa", f"{len(clip_paths)} clip 1080p + Phụ đề")

        # 5. Render & QA Producer Agent (Phòng Dựng Phim & Hậu Kỳ)
        await run_render_qa(bus, req, job_dir, scenes, clip_paths, bgm_path)

        # --- HUMAN-IN-THE-LOOP APPROVAL GATE 2: FINAL VIDEO ---
        if req.require_approval:
            bus.job.status = "awaiting_video_approval"
            bus.job.active_agent = None
            bus.persist()
            studio_url = settings_store.get("public_studio_url", "http://127.0.0.1:3000")
            registry.add_activity(
                "approval",
                f"Video thành phẩm [{bus.job.job_id}] ({bus.job.final_duration}s) đang chờ phê duyệt xuất bản.",
                job_id=bus.job.job_id,
            )
            await bus.emit("job_updated", {"job": bus.job.model_dump()})
            if settings_store.get("auto_notify_zalo", True):
                mobile_mb = bus.job.video_specs.get("mobile_preview_mb", "--")
                mobile_link = f"http://127.0.0.1:8000{bus.job.preview_mobile_url}" if bus.job.preview_mobile_url else studio_url
                await zalo_bot.send_to_admin(
                    f"🎬 VIDEO THÀNH PHẨM CHỜ PHÊ DUYỆT!\n"
                    f"• Mã dự án: {bus.job.job_id}\n"
                    f"• Chủ đề: {bus.job.topic}\n"
                    f"• Thời lượng: {bus.job.final_duration}s • Full HD: {bus.job.video_specs.get('size_mb', '--')} MB\n"
                    f"• Bản nén Mobile 480p ({mobile_mb} MB): {mobile_link}\n"
                    f"• Mở Studio duyệt & sửa lẻ từng cảnh: {studio_url}\n"
                    f"👉 Nhắn /duyet {bus.job.job_id} để đóng gói vào Kho dự án!"
                )
            await bus.video_approval_event.wait()
            await bus.check_controls()

        bus.job.status = "completed"
        bus.job.completed_at = bus.job.completed_at or time.time()
        bus.job.overall_progress = 100.0
        bus.job.active_agent = None
        bus.persist()
        registry.add_activity(
            "pipeline",
            f"Hoàn tất xuất xưởng video [{bus.job.job_id}] ({bus.job.final_duration}s) — lưu vào Kho dự án.",
            job_id=bus.job.job_id,
        )
        await bus.emit("job_completed", {"job": bus.job.model_dump()})

        if req.created_via == "zalo" or settings_store.get("auto_notify_zalo", True):
            await zalo_bot.send_to_admin(
                f"🎉 VIDEO ĐÃ XUẤT XƯỞNG THÀNH CÔNG!\n"
                f"• Mã dự án: {bus.job.job_id}\n"
                f"• Chủ đề: {bus.job.topic}\n"
                f"• Thời lượng: {bus.job.final_duration}s ({bus.job.video_specs.get('resolution', '1080×1920')})\n"
                f"• Dung lượng: {bus.job.video_specs.get('size_mb', '--')} MB"
            )

    except JobCancelledError:
        if bus.job.status != "rejected":
            bus.job.status = "cancelled"
        bus.job.active_agent = None
        bus.persist()
        if bus.job.status == "cancelled":
            registry.add_activity("pipeline", f"Đã hủy dự án [{bus.job.job_id}].", job_id=bus.job.job_id)
        await bus.emit("job_updated", {"job": bus.job.model_dump()})

    except Exception as exc:
        err_msg = f"{type(exc).__name__}: {exc}"
        tb = traceback.format_exc()
        bus.job.status = "failed"
        bus.job.error = err_msg
        bus.persist()
        active = bus.job.active_agent or "render_qa"
        try:
            await bus.update_agent(
                active,
                status="error",
                thought=f"Gặp lỗi trong quá trình xử lý: {err_msg}",
                log=tb[-800:],
            )
        except Exception:
            pass
        await bus.emit("job_failed", {"error": err_msg, "job": bus.job.model_dump()})
