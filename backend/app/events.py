import asyncio
import json
import shutil
import time
from pathlib import Path
from typing import Any, Dict, List, Optional

from .config import JOBS_DIR
from .models import (
    AgentId,
    AgentRuntimeState,
    AgentStatus,
    JobSummary,
    ProductionRequest,
)


AGENT_CATALOG: Dict[AgentId, tuple[str, str]] = {
    "showrunner": ("Scriptwriter Agent", "Phòng Nội Dung & Kịch Bản"),
    "art_designer": ("Art Director Agent", "Phòng Mỹ Thuật & Tạo Hình"),
    "voice_director": ("Voice & Sound Agent", "Phòng Âm Thanh & Lồng Tiếng"),
    "animator": ("Compositor Agent", "Phòng Dựng Phim & Hậu Kỳ"),
    "render_qa": ("Render & QA Producer", "Phòng Dựng Phim & Hậu Kỳ"),
}


class JobCancelledError(Exception):
    pass


class JobBus:
    def __init__(self, job: JobSummary):
        self.job = job
        self.history: List[Dict[str, Any]] = []
        self.subscribers: List[asyncio.Queue] = []

        # Control gates
        self.resume_event = asyncio.Event()
        self.resume_event.set()
        self.cancel_requested = False

        # Approval gates
        self.script_approval_event = asyncio.Event()
        self.video_approval_event = asyncio.Event()

    async def check_controls(self) -> None:
        if self.cancel_requested:
            raise JobCancelledError("Tác vụ đã bị hủy bởi quản trị viên.")
        if not self.resume_event.is_set():
            await self.resume_event.wait()
            if self.cancel_requested:
                raise JobCancelledError("Tác vụ đã bị hủy bởi quản trị viên.")

    def pause(self) -> None:
        if self.job.status == "running":
            self.resume_event.clear()
            self.job.status = "paused"

    def resume(self) -> None:
        if self.job.status == "paused":
            self.job.status = "running"
            self.resume_event.set()

    def cancel(self) -> None:
        self.cancel_requested = True
        self.resume_event.set()
        self.script_approval_event.set()
        self.video_approval_event.set()
        if self.job.status not in ("completed", "failed"):
            self.job.status = "cancelled"

    def approve(self) -> str:
        if self.job.status == "awaiting_script_approval":
            self.job.status = "running"
            self.script_approval_event.set()
            return "script"
        if self.job.status == "awaiting_video_approval":
            self.job.status = "completed"
            self.job.completed_at = time.time()
            self.video_approval_event.set()
            return "video"
        return "none"

    def reject(self, reason: str = "") -> str:
        prev_gate = "none"
        if self.job.status == "awaiting_script_approval":
            prev_gate = "script"
        elif self.job.status == "awaiting_video_approval":
            prev_gate = "video"
        elif self.job.status in ("running", "paused", "queued"):
            prev_gate = "active"
        self.cancel_requested = True
        self.resume_event.set()
        self.script_approval_event.set()
        self.video_approval_event.set()
        self.job.status = "rejected"
        self.job.active_agent = None
        self.job.rejection_reason = reason or "Không đạt yêu cầu phê duyệt."
        return prev_gate

    def persist(self) -> None:
        try:
            job_dir: Path = JOBS_DIR / self.job.job_id
            job_dir.mkdir(parents=True, exist_ok=True)
            meta_file = job_dir / "job_meta.json"
            meta_file.write_text(
                json.dumps(self.job.model_dump(), ensure_ascii=False, indent=2),
                encoding="utf-8",
            )
        except Exception:
            pass

    async def emit(self, event_type: str, payload: Dict[str, Any]) -> None:
        event = {
            "type": event_type,
            "timestamp": time.time(),
            "payload": payload,
        }
        self.history.append(event)
        if len(self.history) > 1200:
            self.history = self.history[-800:]
        for q in list(self.subscribers):
            await q.put(event)

    async def update_agent(
        self,
        agent_id: AgentId,
        *,
        status: Optional[AgentStatus] = None,
        progress: Optional[float] = None,
        thought: Optional[str] = None,
        log: Optional[str] = None,
        output_summary: Optional[Dict[str, Any]] = None,
        overall_progress: Optional[float] = None,
    ) -> None:
        await self.check_controls()
        agent = self.job.agents[agent_id]
        if status is not None:
            agent.status = status
            if status == "working":
                self.job.active_agent = agent_id
        if progress is not None:
            agent.progress = round(min(100.0, max(0.0, progress)), 1)
        if thought is not None:
            agent.thought = thought
        if log is not None:
            agent.logs.append(log)
            if len(agent.logs) > 80:
                agent.logs = agent.logs[-80:]
        if output_summary is not None:
            agent.output_summary.update(output_summary)
        if overall_progress is not None:
            self.job.overall_progress = round(min(100.0, max(0.0, overall_progress)), 1)

        await self.emit(
            "agent_update",
            {
                "agent": agent.model_dump(),
                "active_agent": self.job.active_agent,
                "overall_progress": self.job.overall_progress,
                "job_status": self.job.status,
            },
        )

    async def trigger_handoff(self, from_agent: AgentId, to_agent: AgentId, label: str) -> None:
        await self.check_controls()
        self.job.agents[from_agent].status = "done"
        self.job.agents[from_agent].progress = 100.0
        self.job.handoff = {"from": from_agent, "to": to_agent, "label": label}
        await self.emit(
            "handoff",
            {
                "from": from_agent,
                "to": to_agent,
                "label": label,
                "from_agent_state": self.job.agents[from_agent].model_dump(),
            },
        )
        await asyncio.sleep(0.55)
        self.job.handoff = None

    def subscribe(self) -> asyncio.Queue:
        q: asyncio.Queue = asyncio.Queue()
        self.subscribers.append(q)
        return q

    def unsubscribe(self, q: asyncio.Queue) -> None:
        if q in self.subscribers:
            self.subscribers.remove(q)


class JobRegistry:
    def __init__(self) -> None:
        self._buses: Dict[str, JobBus] = {}
        self.activities: List[Dict[str, Any]] = []
        self._load_persisted_jobs()

    def _load_persisted_jobs(self) -> None:
        if not JOBS_DIR.exists():
            return
        for meta in sorted(JOBS_DIR.glob("*/job_meta.json"), key=lambda p: p.stat().st_mtime):
            try:
                raw = json.loads(meta.read_text(encoding="utf-8"))
                job = JobSummary(**raw)
                # Mark interrupted running jobs cleanly as cancelled/failed
                if job.status in ("running", "queued", "paused"):
                    job.status = "cancelled"
                self._buses[job.job_id] = JobBus(job)
            except Exception:
                continue

    def add_activity(self, category: str, message: str, job_id: Optional[str] = None) -> None:
        self.activities.insert(
            0,
            {
                "id": f"act_{int(time.time() * 1000)}_{len(self.activities)}",
                "timestamp": time.time(),
                "category": category,  # pipeline | approval | zalo | system
                "message": message,
                "job_id": job_id,
            },
        )
        if len(self.activities) > 120:
            self.activities = self.activities[:120]

    def create_job(self, job_id: str, req: ProductionRequest) -> JobBus:
        agents: Dict[AgentId, AgentRuntimeState] = {
            aid: AgentRuntimeState(agent_id=aid, name=name, role=role)
            for aid, (name, role) in AGENT_CATALOG.items()
        }
        job = JobSummary(
            job_id=job_id,
            topic=req.topic,
            style=req.style,
            aspect_ratio=req.aspect_ratio,
            target_duration=req.target_duration,
            simulation_mode=req.simulation_mode,
            require_approval=req.require_approval,
            priority=req.priority,
            created_via=req.created_via,
            created_at=time.time(),
            status="queued",
            agents=agents,
        )
        bus = JobBus(job)
        self._buses[job_id] = bus
        bus.persist()
        self.add_activity(
            "zalo" if req.created_via == "zalo" else "pipeline",
            f"Khởi tạo dự án '{req.topic[:48]}' ({round(req.target_duration / 60, 1)} phút) qua {req.created_via.upper()}.",
            job_id=job_id,
        )
        return bus

    def get(self, job_id: str) -> Optional[JobBus]:
        return self._buses.get(job_id)

    def delete_job(self, job_id: str) -> bool:
        bus = self._buses.pop(job_id, None)
        if bus:
            bus.cancel()
        job_dir = JOBS_DIR / job_id
        removed_disk = False
        if job_dir.exists():
            shutil.rmtree(job_dir, ignore_errors=True)
            removed_disk = True
        if bus or removed_disk:
            self.add_activity(
                "system",
                f"Đã xóa vĩnh viễn dự án [{job_id}] và dọn sạch file lưu trữ trên ổ cứng.",
            )
            return True
        return False

    def all_buses(self) -> List[JobBus]:
        # Sort high priority + newest first
        return sorted(
            self._buses.values(),
            key=lambda b: (0 if b.job.priority == "high" else 1, -b.job.created_at),
        )

    def list_jobs(self) -> List[Dict[str, Any]]:
        return [b.job.model_dump() for b in self.all_buses()]


registry = JobRegistry()


def format_sse(event: Dict[str, Any]) -> str:
    return f"event: {event['type']}\ndata: {json.dumps(event, ensure_ascii=False)}\n\n"
