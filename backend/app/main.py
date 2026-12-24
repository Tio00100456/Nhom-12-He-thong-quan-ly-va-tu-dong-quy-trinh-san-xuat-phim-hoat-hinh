import asyncio
import json
import os
import time
import uuid
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, AsyncGenerator, Dict, List, Optional

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from .autopilot import autopilot_background_loop, autopilot_manager
from .config import (
    GEMINI_API_KEY,
    JOBS_DIR,
    OPENAI_API_KEY,
    TTS_PROVIDER,
    get_ffmpeg_path,
)
from .events import format_sse, registry
from .models import ProductionRequest
from .pipeline.orchestrator import run_production_pipeline
from .pipeline.partial_rerender import rerender_single_scene
from .series_store import series_store
from .settings_store import settings_store
from .zalo_bot.scheduler import daily_report_scheduler_loop, zalo_polling_loop
from .zalo_bot.service import zalo_bot


@asynccontextmanager
async def lifespan(_app: FastAPI):
    scheduler_task = asyncio.create_task(daily_report_scheduler_loop())
    polling_task = asyncio.create_task(zalo_polling_loop(_launch_job))
    autopilot_task = asyncio.create_task(autopilot_background_loop(_launch_job))
    registry.add_activity("system", "Trụ sở AI Anime Studio 3D (CEO Thân Thành Đạt & PGĐ Đỗ Đặng Thành) đã mở cửa!")
    yield
    scheduler_task.cancel()
    polling_task.cancel()
    autopilot_task.cancel()


app = FastAPI(
    title="AI Animation Studio — Virtual Agent Office API",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

JOBS_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/media", StaticFiles(directory=str(JOBS_DIR)), name="media")


_pipeline_sem = asyncio.Semaphore(2)


async def _run_queued_job(bus, req: ProductionRequest) -> None:
    async with _pipeline_sem:
        await run_production_pipeline(bus, req)


async def _launch_job(req: ProductionRequest) -> Dict[str, Any]:
    job_id = f"studio_{uuid.uuid4().hex[:8]}"
    bus = registry.create_job(job_id, req)
    asyncio.create_task(_run_queued_job(bus, req))
    return {"job_id": job_id, "job": bus.job.model_dump()}


@app.get("/api/health")
async def health():
    ffmpeg_bin = get_ffmpeg_path()
    return {
        "status": "ok",
        "ffmpeg_path": ffmpeg_bin,
        "ffmpeg_available": Path(ffmpeg_bin).exists() or ffmpeg_bin == "ffmpeg",
        "llm_configured": bool(settings_store.get("gemini_api_key") or settings_store.get("openai_api_key") or GEMINI_API_KEY or OPENAI_API_KEY),
        "llm_provider": "gemini" if (settings_store.get("gemini_api_key") or GEMINI_API_KEY) else ("openai" if (settings_store.get("openai_api_key") or OPENAI_API_KEY) else "procedural_fallback"),
        "tts_provider": TTS_PROVIDER,
        "zalo_connected": settings_store.zalo_connected(),
    }


@app.get("/api/overview")
async def get_overview():
    buses = registry.all_buses()
    jobs = [b.job for b in buses]
    completed = [j for j in jobs if j.status == "completed"]
    running = [j for j in jobs if j.status in ("running", "queued", "paused")]
    pending = [j for j in jobs if j.status in ("awaiting_script_approval", "awaiting_video_approval")]

    durations = [j.final_duration or j.target_duration for j in completed]
    avg_dur = round(sum(durations) / len(durations), 1) if durations else 0.0

    # Lightweight telemetry for Executive Dashboard
    active_load = min(96, 18 + len(running) * 28)
    ram_load = min(92, 32 + len(running) * 16)
    api_quota_pct = 94 if not settings_store.get("gemini_api_key") else 82

    active_agents = {j.active_agent for j in running if j.active_agent}
    department_metrics = [
        {
            "id": "content_script",
            "name": "Phòng Nội Dung & Kịch Bản",
            "provider": "Gemini / Local Story Engine",
            "load_percent": 78 if "showrunner" in active_agents else (22 if running else 8),
            "quota_remaining": 92 if not settings_store.get("gemini_api_key") else 84,
            "color": "#F59E0B",
        },
        {
            "id": "art_visual",
            "name": "Phòng Mỹ Thuật & Tạo Hình",
            "provider": "Pillow 2D / Hugging Face",
            "load_percent": 86 if "art_designer" in active_agents else (24 if running else 10),
            "quota_remaining": 96 if not settings_store.get("hf_token") else 88,
            "color": "#EC4899",
        },
        {
            "id": "audio_voice",
            "name": "Phòng Âm Thanh & Lồng Tiếng",
            "provider": "Edge-TTS + Mood BGM",
            "load_percent": 72 if "voice_director" in active_agents else (18 if running else 6),
            "quota_remaining": 98,
            "color": "#38BDF8",
        },
        {
            "id": "post_production",
            "name": "Phòng Dựng Phim & Hậu Kỳ",
            "provider": "FFmpeg Chunked 1080p",
            "load_percent": 94 if ("animator" in active_agents or "render_qa" in active_agents) else (28 if running else 12),
            "quota_remaining": 100,
            "color": "#A855F7",
        },
    ]

    return {
        "kpis": {
            "total_videos": len(completed),
            "running_jobs": len(running),
            "pending_approvals": len(pending),
            "avg_duration_sec": avg_dur,
            "zalo_connected": settings_store.zalo_connected(),
            "daily_report_time": settings_store.get("daily_report_time", "21:00"),
            "cpu_percent": active_load,
            "ram_percent": ram_load,
            "api_quota_remaining": api_quota_pct,
        },
        "department_metrics": department_metrics,
        "activities": registry.activities[:40],
        "jobs": [j.model_dump() for j in jobs],
    }


@app.get("/api/jobs")
async def list_jobs():
    return {"jobs": registry.list_jobs()}


@app.post("/api/jobs")
async def create_job(req: ProductionRequest):
    return await _launch_job(req)


@app.get("/api/jobs/{job_id}")
async def get_job(job_id: str):
    bus = registry.get(job_id)
    if not bus:
        raise HTTPException(status_code=404, detail="Job not found")
    return {"job": bus.job.model_dump()}


@app.post("/api/jobs/{job_id}/pause")
async def pause_job(job_id: str):
    bus = registry.get(job_id)
    if not bus:
        raise HTTPException(status_code=404, detail="Job not found")
    bus.pause()
    bus.persist()
    registry.add_activity("pipeline", f"Đã tạm dừng dự án [{job_id}].", job_id=job_id)
    await bus.emit("job_updated", {"job": bus.job.model_dump()})
    return {"job": bus.job.model_dump()}


@app.post("/api/jobs/{job_id}/resume")
async def resume_job(job_id: str):
    bus = registry.get(job_id)
    if not bus:
        raise HTTPException(status_code=404, detail="Job not found")
    bus.resume()
    bus.persist()
    registry.add_activity("pipeline", f"Đã tiếp tục chạy dự án [{job_id}].", job_id=job_id)
    await bus.emit("job_updated", {"job": bus.job.model_dump()})
    return {"job": bus.job.model_dump()}


@app.post("/api/jobs/{job_id}/cancel")
async def cancel_job(job_id: str):
    bus = registry.get(job_id)
    if not bus:
        raise HTTPException(status_code=404, detail="Job not found")
    bus.cancel()
    bus.persist()
    await bus.emit("job_updated", {"job": bus.job.model_dump()})
    return {"job": bus.job.model_dump()}


@app.post("/api/jobs/{job_id}/priority")
async def toggle_priority(job_id: str):
    bus = registry.get(job_id)
    if not bus:
        raise HTTPException(status_code=404, detail="Job not found")
    bus.job.priority = "normal" if bus.job.priority == "high" else "high"
    bus.persist()
    return {"job": bus.job.model_dump()}


class SceneEditPayload(BaseModel):
    scenes: List[Dict[str, Any]]


@app.put("/api/jobs/{job_id}/scenes")
async def update_job_scenes(job_id: str, payload: SceneEditPayload):
    bus = registry.get(job_id)
    if not bus:
        raise HTTPException(status_code=404, detail="Job not found")
    edit_map = {int(item["scene_id"]): item for item in payload.scenes if "scene_id" in item}
    for s in bus.job.scenes:
        if s.scene_id in edit_map:
            upd = edit_map[s.scene_id]
            if "dialogue_vi" in upd:
                s.dialogue_vi = str(upd["dialogue_vi"])
            if "dialogue_en" in upd:
                s.dialogue_en = str(upd["dialogue_en"])
    bus.persist()
    await bus.emit("scenes_batch", {"scenes": [s.model_dump() for s in bus.job.scenes]})
    return {"job": bus.job.model_dump()}


class SingleSceneRerenderPayload(BaseModel):
    dialogue_vi: Optional[str] = None
    dialogue_en: Optional[str] = None
    framing_mode: Optional[str] = None
    character_pose: Optional[str] = None


@app.post("/api/jobs/{job_id}/scenes/{scene_id}/rerender")
async def partial_rerender_scene(
    job_id: str,
    scene_id: int,
    payload: SingleSceneRerenderPayload,
):
    bus = registry.get(job_id)
    if not bus:
        raise HTTPException(status_code=404, detail="Job not found")
    try:
        updated_scene = await rerender_single_scene(
            bus, scene_id, payload.model_dump(exclude_none=True)
        )
        return {"scene": updated_scene.model_dump(), "job": bus.job.model_dump()}
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Re-render failed: {exc}")


@app.post("/api/jobs/{job_id}/approve")
async def approve_job(job_id: str):
    bus = registry.get(job_id)
    if not bus:
        raise HTTPException(status_code=404, detail="Job not found")
    gate = bus.approve()
    if gate == "none":
        raise HTTPException(status_code=400, detail="Job is not awaiting approval")
    bus.persist()
    gate_vi = "Kịch bản phân cảnh" if gate == "script" else "Video thành phẩm"
    registry.add_activity("approval", f"Đã phê duyệt {gate_vi} cho dự án [{job_id}] trên Web.", job_id=job_id)
    await bus.emit("job_updated", {"job": bus.job.model_dump()})
    return {"approved_gate": gate, "job": bus.job.model_dump()}


class RejectJobPayload(BaseModel):
    reason: str = ""
    regenerate: bool = False


@app.post("/api/jobs/{job_id}/reject")
async def reject_job(job_id: str, payload: RejectJobPayload):
    bus = registry.get(job_id)
    if not bus:
        raise HTTPException(status_code=404, detail="Job not found")
    bus.reject(payload.reason or "Không đạt yêu cầu phê duyệt trên Web.")
    bus.persist()
    registry.add_activity(
        "approval",
        f"Đã KHÔNG DUYỆT dự án [{job_id}]. Lý do: {bus.job.rejection_reason}",
        job_id=job_id,
    )
    await bus.emit("job_updated", {"job": bus.job.model_dump()})

    new_job = None
    if payload.regenerate:
        old = bus.job
        req = ProductionRequest(
            topic=f"{old.topic} (Bản chỉnh sửa: {payload.reason})" if payload.reason else old.topic,
            style=old.style,
            aspect_ratio=old.aspect_ratio,
            target_duration=old.target_duration,
            simulation_mode=old.simulation_mode,
            fps=30,
            require_approval=old.require_approval,
            created_via="web",
        )
        created = await _launch_job(req)
        new_job = created["job"]

    await zalo_bot.send_to_admin(
        f"❌ DỰ ÁN [{job_id}] ĐÃ BỊ TỪ CHỐI TRÊN WEB\n"
        f"• Lý do: {bus.job.rejection_reason}"
        + (f"\n🔄 Đã tự động tạo bản làm lại: [{new_job['job_id']}]" if new_job else "")
    )
    return {"job": bus.job.model_dump(), "regenerated_job": new_job}


@app.delete("/api/jobs/{job_id}")
async def delete_job_permanently(job_id: str):
    ok = registry.delete_job(job_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Job not found")
    return {"deleted": True, "job_id": job_id}


# === SERIES & CHARACTER BIBLE ENDPOINTS ===

@app.get("/api/series")
async def list_series():
    return {"series": series_store.list_all()}


@app.post("/api/series")
async def create_series(payload: Dict[str, Any]):
    item = series_store.create(payload)
    registry.add_activity("system", f"Đã tạo Series / Character Bible mới: '{item['name']}'.")
    return {"series": item}


@app.delete("/api/series/{series_id}")
async def delete_series(series_id: str):
    if not series_store.delete(series_id):
        raise HTTPException(status_code=400, detail="Cannot delete default or missing series")
    return {"deleted": True, "series_id": series_id}


@app.post("/api/jobs/{job_id}/duplicate")
async def duplicate_job(job_id: str):
    bus = registry.get(job_id)
    if not bus:
        raise HTTPException(status_code=404, detail="Job not found")
    old = bus.job
    req = ProductionRequest(
        topic=f"{old.topic} (Tập tiếp theo)",
        style=old.style,
        aspect_ratio=old.aspect_ratio,
        target_duration=old.target_duration,
        simulation_mode=old.simulation_mode,
        fps=30,
        require_approval=old.require_approval,
        created_via="web",
    )
    return await _launch_job(req)


@app.get("/api/jobs/{job_id}/events")
async def stream_job_events(job_id: str, request: Request):
    bus = registry.get(job_id)
    if not bus:
        raise HTTPException(status_code=404, detail="Job not found")

    async def event_generator() -> AsyncGenerator[str, None]:
        q = bus.subscribe()
        try:
            snapshot = {
                "type": "snapshot",
                "payload": {"job": bus.job.model_dump()},
            }
            yield format_sse(snapshot)

            if bus.job.status in ("completed", "failed", "cancelled"):
                return

            while True:
                if await request.is_disconnected():
                    break
                try:
                    event = await asyncio.wait_for(q.get(), timeout=15.0)
                    yield format_sse(event)
                    if event["type"] in ("job_completed", "job_failed"):
                        break
                except asyncio.TimeoutError:
                    yield ": keep-alive\n\n"
        finally:
            bus.unsubscribe(q)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@app.get("/api/jobs/{job_id}/download")
async def download_video(job_id: str):
    mp4_path = JOBS_DIR / job_id / "output_final.mp4"
    if not mp4_path.exists():
        raise HTTPException(status_code=404, detail="Video not ready yet")
    return FileResponse(
        path=str(mp4_path),
        media_type="video/mp4",
        filename=f"AI_Anime_Studio_{job_id}.mp4",
    )


@app.get("/api/jobs/{job_id}/subtitles")
async def get_subtitles(job_id: str):
    srt_path = JOBS_DIR / job_id / "subtitles" / "subtitles_bilingual.srt"
    if not srt_path.exists():
        raise HTTPException(status_code=404, detail="Subtitles not ready yet")
    return {"srt": srt_path.read_text(encoding="utf-8")}


@app.get("/api/jobs/{job_id}/script.json")
async def download_script_json(job_id: str):
    bus = registry.get(job_id)
    if not bus:
        raise HTTPException(status_code=404, detail="Job not found")
    return {
        "job_id": bus.job.job_id,
        "topic": bus.job.topic,
        "style": bus.job.style,
        "target_duration": bus.job.target_duration,
        "scenes": [s.model_dump() for s in bus.job.scenes],
    }


# === SETTINGS & ZALO BOT ENDPOINTS ===

@app.get("/api/settings")
async def get_settings():
    return {
        "settings": settings_store.get_all(),
        "zalo_connected": settings_store.zalo_connected(),
    }


@app.put("/api/settings")
async def save_settings(payload: Dict[str, Any]):
    updated = settings_store.save(payload)
    registry.add_activity("system", "Đã cập nhật cấu hình Studio & Zalo Bot.")
    return {
        "settings": updated,
        "zalo_connected": settings_store.zalo_connected(),
    }


class ZaloSimMessage(BaseModel):
    text: str
    sender_id: str = "zalo_admin_sim"


@app.get("/api/zalo/messages")
async def get_zalo_messages():
    return {"messages": zalo_bot.messages}


@app.post("/api/zalo/simulate")
async def simulate_zalo_message(payload: ZaloSimMessage):
    reply = await zalo_bot.handle_command(
        raw_text=payload.text,
        sender_id=payload.sender_id,
        start_job_cb=_launch_job,
    )
    return {"reply": reply, "messages": zalo_bot.messages}


@app.post("/api/zalo/daily-report/test")
async def trigger_daily_report():
    msg = await zalo_bot.send_daily_summary()
    return {"message": msg, "messages": zalo_bot.messages}


@app.post("/api/zalo/webhook")
async def zalo_oa_webhook(request: Request):
    """
    Official Zalo OA Webhook endpoint.
    Receives `user_send_text` events from Zalo OA platform, parses commands,
    triggers the 5-Agent pipeline, and replies via Zalo OA CS API.
    """
    try:
        body = await request.json()
    except Exception:
        return {"ok": True}

    event_name = body.get("event_name", "")
    if event_name == "user_send_text":
        sender_id = str(body.get("sender", {}).get("id", "zalo_user"))
        text = str(body.get("message", {}).get("text", "")).strip()
        if text:
            await zalo_bot.handle_command(
                raw_text=text,
                sender_id=sender_id,
                start_job_cb=_launch_job,
            )
    return {"ok": True}


# === AUTONOMOUS CEO AUTO-PILOT & VIETNAMESE VOICE COMMAND ENDPOINTS ===

class AutoPilotConfigPayload(BaseModel):
    enabled: Optional[bool] = None
    interval_minutes: Optional[int] = None
    require_approval: Optional[bool] = None
    trigger_now: bool = False


@app.get("/api/autopilot")
async def get_autopilot():
    return {"autopilot": autopilot_manager.status_dict()}


@app.post("/api/ideas/brainstorm")
async def brainstorm_breakthrough_ideas():
    ideas = autopilot_manager.generate_ideas()
    registry.add_activity(
        "system",
        "Phòng Nội Dung vừa đề xuất 5 ý tưởng đột phá theo 5 thể loại kể chuyện Papercraft 3D.",
    )
    return {"ideas": ideas}


@app.post("/api/autopilot")
async def update_autopilot(payload: AutoPilotConfigPayload):
    if payload.enabled is not None:
        autopilot_manager.enabled = payload.enabled
        registry.add_activity(
            "system",
            f"Giám đốc Thân Thành Đạt đã {'BẬT' if payload.enabled else 'TẮT'} Chế độ Tự Hành (Auto-Pilot).",
        )
    if payload.interval_minutes is not None:
        autopilot_manager.interval_minutes = max(3, min(180, payload.interval_minutes))
    if payload.require_approval is not None:
        autopilot_manager.require_approval = payload.require_approval

    if payload.trigger_now:
        res = await autopilot_manager.trigger_autonomous_cycle(_launch_job)
        return res
    return {"autopilot": autopilot_manager.status_dict()}


class VoiceCommandPayload(BaseModel):
    transcript: str


@app.post("/api/voice/command")
async def execute_voice_command(payload: VoiceCommandPayload):
    """
    Parse natural Vietnamese voice commands from the Executive Voice Assistant:
    - "Làm cho anh một video 6 phút chủ đề bí ẩn đại dương"
    - "Báo cáo tiến độ hôm nay"
    - "Phê duyệt dự án"
    - "Bật chế độ tự hành" / "Bật mùa đông" / "Bật trang trí Noel" / "Bật Tết"
    """
    import re

    text = payload.transcript.strip()
    lower = text.lower()
    registry.add_activity("system", f"🎙️ Lệnh giọng nói: \"{text}\"")

    # 1. Weather / Season / Festive Decoration Voice Shortcuts
    if any(k in lower for k in ("noel", "giáng sinh")):
        return {
            "action": "set_environment",
            "ui_action": {"season": "winter", "weather": "snow", "event": "christmas"},
            "speech_reply": "Đã bật không khí Giáng sinh, tuyết rơi và cây thông Noel tại trụ sở công ty!",
        }
    if any(k in lower for k in ("tết", "nguyên đán")):
        return {
            "action": "set_environment",
            "ui_action": {"season": "spring", "weather": "sunny", "event": "tet"},
            "speech_reply": "Đã trang trí Tết Nguyên Đán với cây đào, cây mai và đèn lồng đỏ khắp trụ sở!",
        }
    if "halloween" in lower:
        return {
            "action": "set_environment",
            "ui_action": {"timeOfDay": "night", "event": "halloween"},
            "speech_reply": "Đã bật chế độ trang trí Halloween với đèn lồng bí ngô lung linh!",
        }
    if "trung thu" in lower:
        return {
            "action": "set_environment",
            "ui_action": {"timeOfDay": "night", "event": "mid_autumn"},
            "speech_reply": "Đã bật trang trí Tết Trung Thu với đèn ông sao quanh văn phòng!",
        }
    if "mùa đông" in lower or "tuyết" in lower:
        return {
            "action": "set_environment",
            "ui_action": {"season": "winter", "weather": "snow"},
            "speech_reply": "Đã chuyển thời tiết ngoài sân sang mùa đông tuyết rơi!",
        }
    if "mùa thu" in lower:
        return {
            "action": "set_environment",
            "ui_action": {"season": "autumn", "weather": "sunny"},
            "speech_reply": "Đã chuyển cảnh quan công ty sang mùa thu lá vàng rơi!",
        }
    if "mùa xuân" in lower:
        return {
            "action": "set_environment",
            "ui_action": {"season": "spring", "weather": "sunny"},
            "speech_reply": "Đã chuyển cảnh quan sang mùa xuân hoa anh đào nở rộ!",
        }
    if "mưa" in lower:
        return {
            "action": "set_environment",
            "ui_action": {"weather": "rain"},
            "speech_reply": "Đã bật hiệu ứng trời mưa ngoài sân vườn công ty!",
        }

    # 2. Auto-Pilot Toggle
    if "tự hành" in lower or "auto pilot" in lower or "tự nghĩ ý tưởng" in lower:
        if "tắt" in lower:
            autopilot_manager.enabled = False
            return {
                "action": "autopilot",
                "speech_reply": "Đã tắt chế độ tự hành Auto-Pilot.",
            }
        autopilot_manager.enabled = True
        res = await autopilot_manager.trigger_autonomous_cycle(_launch_job)
        best_topic = autopilot_manager.selected_idea["topic"] if autopilot_manager.selected_idea else "ý tưởng mới"
        return {
            "action": "job_created",
            "job": res["job"],
            "speech_reply": f"Đã bật chế độ tự hành! Giám đốc Thân Thành Đạt và Phó Giám đốc Đỗ Đặng Thành vừa chốt chủ đề {best_topic}.",
        }

    # 3. Report / Status
    if any(k in lower for k in ("báo cáo", "tiến độ", "trạng thái", "tổng kết")):
        buses = registry.all_buses()
        running_n = sum(1 for b in buses if b.job.status in ("running", "queued"))
        pending_n = sum(1 for b in buses if b.job.status in ("awaiting_script_approval", "awaiting_video_approval"))
        done_n = sum(1 for b in buses if b.job.status == "completed")
        return {
            "action": "report",
            "speech_reply": f"Báo cáo sếp: Hiện công ty có {running_n} dự án đang chạy, {pending_n} dự án chờ phê duyệt và {done_n} video đã hoàn thành.",
        }

    # 4. Approve pending project
    if "duyệt" in lower:
        for b in registry.all_buses():
            if b.job.status in ("awaiting_script_approval", "awaiting_video_approval"):
                gate = b.approve()
                b.persist()
                return {
                    "action": "approved",
                    "job": b.job.model_dump(),
                    "speech_reply": f"Đã phê duyệt {gate} cho dự án {b.job.topic}. Các phòng ban đang tiếp tục sản xuất!",
                }
        return {
            "action": "noop",
            "speech_reply": "Hiện không có dự án nào đang chờ phê duyệt thưa sếp.",
        }

    # 5. Create Video by Voice: "Làm cho anh một video 2 phút chủ đề tiệm sửa đồng hồ ký ức"
    dur_min = 2.0
    m_dur = re.search(r"(\d+(?:[.,]\d+)?)\s*(?:phút|p\b|min)", lower)
    if m_dur:
        dur_min = max(1.0, min(3.0, float(m_dur.group(1).replace(",", "."))))
    elif "rưỡi" in lower:
        dur_min = 1.5

    topic = text
    m_topic = re.search(r"(?:chủ đề|về|nội dung)\s+(.+)$", text, flags=re.IGNORECASE)
    if m_topic:
        topic = m_topic.group(1).strip(" .!?")
    else:
        topic = re.sub(
            r"^(?:hãy\s+)?(?:làm|tạo|sản xuất)\s+(?:cho\s+anh\s+|cho\s+tôi\s+)?(?:một\s+)?(?:video\s+)?(?:\d+(?:[.,]\d+)?\s*(?:phút|p)\s*)?",
            "",
            text,
            flags=re.IGNORECASE,
        ).strip(" .!?")

    if len(topic) < 3:
        topic = text

    req = ProductionRequest(
        topic=topic,
        style="papercraft_3d",
        aspect_ratio="9:16",
        target_duration=int(round(dur_min * 60)),
        simulation_mode=True,
        fps=30,
        require_approval=False,
        created_via="web",
    )
    created = await _launch_job(req)
    return {
        "action": "job_created",
        "job": created["job"],
        "speech_reply": f"Đã nhận lệnh! Ban Giám đốc và 4 phòng ban đang họp sản xuất video Papercraft 3D dài {dur_min:g} phút chủ đề {topic}.",
    }
