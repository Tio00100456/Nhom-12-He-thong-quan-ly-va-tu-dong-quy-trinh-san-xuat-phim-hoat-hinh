import re
import time
from datetime import datetime
from typing import Any, Awaitable, Callable, Dict, List, Optional
import httpx

from ..events import registry
from ..models import ProductionRequest
from ..settings_store import settings_store


class ZaloBotService:
    def __init__(self) -> None:
        self.bot_info: Optional[Dict[str, Any]] = None
        self.seen_message_ids: set[str] = set()
        self.messages: List[Dict[str, Any]] = [
            {
                "id": "zalo_welcome",
                "sender": "bot",
                "text": (
                    "🤖 AI Anime Studio Bot đã sẵn sàng!\n"
                    "Các lệnh hỗ trợ:\n"
                    "• /taovideo [chủ đề] | [1-3p]\n"
                    "• /tuhanh [bat|tat] — Bật/tắt chế độ Tự Hành (Auto-Pilot)\n"
                    "• /baocao hoặc /trangthai\n"
                    "• /duyet [mã_dự_án] — Phê duyệt dự án\n"
                    "• /huyduyet [mã_dự_án] — Hủy duyệt trong Chờ phê duyệt\n"
                    "• /huongdan"
                ),
                "timestamp": time.time(),
                "delivered_oa": False,
            }
        ]

    def _is_zalo_bot_platform(self, token: str) -> bool:
        return ":" in token and len(token) > 20

    def _record(self, sender: str, text: str, delivered_oa: bool = False) -> Dict[str, Any]:
        msg = {
            "id": f"zmsg_{int(time.time() * 1000)}_{len(self.messages)}",
            "sender": sender,
            "text": text,
            "timestamp": time.time(),
            "delivered_oa": delivered_oa,
        }
        self.messages.append(msg)
        if len(self.messages) > 150:
            self.messages = self.messages[-150:]
        return msg

    async def verify_bot(self) -> Optional[Dict[str, Any]]:
        token = str(settings_store.get("zalo_oa_access_token", "")).strip()
        if not self._is_zalo_bot_platform(token):
            return None
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.get(f"https://bot-api.zapps.me/bot{token}/getMe")
                data = resp.json()
                if data.get("ok") and isinstance(data.get("result"), dict):
                    self.bot_info = data["result"]
                    return self.bot_info
        except Exception:
            pass
        return None

    async def send_to_admin(self, text: str, recipient_id: Optional[str] = None) -> Dict[str, Any]:
        token = str(settings_store.get("zalo_oa_access_token", "")).strip()
        uid = (recipient_id or str(settings_store.get("zalo_admin_user_id", ""))).strip()
        delivered = False

        if token and uid and uid != "zalo_admin_sim":
            try:
                async with httpx.AsyncClient(timeout=15.0) as client:
                    if self._is_zalo_bot_platform(token):
                        # Official Zalo Bot Platform API (bot-api.zapps.me)
                        resp = await client.post(
                            f"https://bot-api.zapps.me/bot{token}/sendMessage",
                            headers={"Content-Type": "application/json"},
                            json={"chat_id": uid, "text": text[:1950]},
                        )
                        if resp.status_code == 200:
                            body = resp.json()
                            delivered = bool(body.get("ok", True))
                    else:
                        # Legacy Zalo OA API v3
                        resp = await client.post(
                            "https://openapi.zalo.me/v3.0/oa/message/cs",
                            headers={"access_token": token, "Content-Type": "application/json"},
                            json={"recipient": {"user_id": uid}, "message": {"text": text[:1950]}},
                        )
                        if resp.status_code == 200:
                            delivered = True
            except Exception:
                delivered = False

        return self._record("bot", text, delivered_oa=delivered)

    def build_status_report(self) -> str:
        buses = registry.all_buses()
        running = [b.job for b in buses if b.job.status in ("running", "queued", "paused")]
        pending = [
            b.job
            for b in buses
            if b.job.status in ("awaiting_script_approval", "awaiting_video_approval")
        ]
        completed = [b.job for b in buses if b.job.status == "completed"]

        lines = [
            f"📊 BÁO CÁO STUDIO ({datetime.now().strftime('%H:%M %d/%m/%Y')})",
            f"• Đang sản xuất: {len(running)} dự án",
            f"• Chờ phê duyệt: {len(pending)} dự án",
            f"• Đã hoàn thành: {len(completed)} video",
        ]

        if running:
            lines.append("\n🔥 Đang chạy:")
            for j in running[:4]:
                lines.append(
                    f"  - [{j.job_id}] {j.topic[:34]}... ({round(j.overall_progress)}% • {j.active_agent or j.status})"
                )

        if pending:
            lines.append("\n⏳ Chờ duyệt (nhắn /duyet [mã] để duyệt ngay):")
            for j in pending[:4]:
                gate = "Kịch bản" if j.status == "awaiting_script_approval" else "Video thành phẩm"
                lines.append(f"  - [{j.job_id}] {gate}: {j.topic[:32]}...")

        return "\n".join(lines)

    def build_daily_summary(self) -> str:
        buses = registry.all_buses()
        today_str = datetime.now().strftime("%Y-%m-%d")
        completed_today = []
        for b in buses:
            if b.job.status == "completed":
                ts = b.job.completed_at or b.job.created_at
                if datetime.fromtimestamp(ts).strftime("%Y-%m-%d") == today_str:
                    completed_today.append(b.job)

        total_sec = sum(j.final_duration or j.target_duration for j in completed_today)
        total_min = round(total_sec / 60.0, 1)
        pending = [
            b.job
            for b in buses
            if b.job.status in ("awaiting_script_approval", "awaiting_video_approval")
        ]

        lines = [
            f"🌙 BÁO CÁO TỔNG KẾT CUỐI NGÀY ({datetime.now().strftime('%d/%m/%Y')})",
            "━━━━━━━━━━━━━━━━━━━━",
            f"✅ Video hoàn thành hôm nay: {len(completed_today)} video",
            f"⏱️ Tổng thời lượng xuất bản: {total_min} phút ({int(total_sec)}s)",
            f"⏳ Dự án đang chờ phê duyệt: {len(pending)}",
        ]
        if completed_today:
            lines.append("\n🎬 Danh sách video hoàn tất:")
            for j in completed_today[:6]:
                lines.append(
                    f"  • [{j.job_id}] {j.topic[:36]} ({round((j.final_duration or j.target_duration)/60, 1)}p)"
                )
        if pending:
            lines.append("\n📌 Cần bạn duyệt:")
            for j in pending[:4]:
                lines.append(f"  • /duyet {j.job_id} — {j.topic[:34]}")
        return "\n".join(lines)

    async def send_daily_summary(self) -> Dict[str, Any]:
        report = self.build_daily_summary()
        registry.add_activity("zalo", "Đã gửi Báo cáo tổng kết cuối ngày qua Zalo Bot.")
        return await self.send_to_admin(report)

    async def handle_command(
        self,
        raw_text: str,
        sender_id: str,
        start_job_cb: Callable[[ProductionRequest], Awaitable[Dict[str, Any]]],
    ) -> Dict[str, Any]:
        text = raw_text.strip()
        self._record("user", text)

        # Auto-save real Zalo chat_id as Admin ID on first contact!
        if sender_id and sender_id != "zalo_admin_sim":
            cur_admin = str(settings_store.get("zalo_admin_user_id", "")).strip()
            if not cur_admin:
                settings_store.save({"zalo_admin_user_id": sender_id})
                registry.add_activity("zalo", f"Đã tự động liên kết Zalo Admin Chat ID: {sender_id}")

        lower = text.lower()

        # 0. Batch Queue: `/batch` (multi-line) or `;`-separated topics in `/taovideo`
        if lower.startswith("/batch") or (lower.startswith("/taovideo") and (";" in text or "\n" in text)):
            body = re.sub(r"^(/batch|/taovideo)\s*", "", text, flags=re.IGNORECASE).strip()
            raw_items = [x.strip() for x in re.split(r"[\n;]+", body) if x.strip()]
            if not raw_items:
                return await self.send_to_admin(
                    "⚠️ Cú pháp giao hàng loạt (Batch Queue):\n/batch\nChủ đề 1 | 3p\nChủ đề 2 | 5p\nChủ đề 3 | 7p",
                    recipient_id=sender_id,
                )
            created_lines: List[str] = []
            for idx, item in enumerate(raw_items[:8], start=1):
                dur_min = 3
                tp = item
                if "|" in item:
                    p0, p1 = [p.strip() for p in item.split("|", 1)]
                    tp = p0
                    m = re.search(r"(\d+)", p1)
                    if m:
                        dur_min = int(m.group(1))
                else:
                    m = re.search(r"(\d+)\s*(?:p|phút|min)", item, flags=re.IGNORECASE)
                    if m:
                        dur_min = int(m.group(1))
                        tp = re.sub(r"\d+\s*(?:p|phút|min)", "", item, flags=re.IGNORECASE).strip(" |-")
                if len(tp) < 3:
                    continue
                dur_min = max(1, min(3, dur_min))
                req = ProductionRequest(
                    topic=tp,
                    style="papercraft_3d",
                    aspect_ratio="9:16",
                    target_duration=dur_min * 60,
                    simulation_mode=True,
                    fps=30,
                    require_approval=False,
                    created_via="zalo",
                )
                c = await start_job_cb(req)
                created_lines.append(f"  {idx}. [{c['job_id']}] {tp[:36]} ({dur_min}p)")

            if not created_lines:
                return await self.send_to_admin("⚠️ Không nhận diện được chủ đề hợp lệ nào.", recipient_id=sender_id)

            registry.add_activity("zalo", f"Zalo Batch Queue: đã xếp hàng {len(created_lines)} dự án video tự động.")
            return await self.send_to_admin(
                f"📦 ĐÃ XẾP HÀNG ĐỢI BATCH ({len(created_lines)} VIDEO)!\n"
                + "\n".join(created_lines)
                + "\n\n🚀 Văn phòng AI 3D sẽ tự động sản xuất lần lượt. Nhắn /baocao để xem tiến độ!",
                recipient_id=sender_id,
            )

        # 1. /taovideo [chủ đề] | [3-10p]
        if lower.startswith("/taovideo") or lower.startswith("tạo video"):
            body = re.sub(r"^(/taovideo|tạo video)\s*", "", text, flags=re.IGNORECASE).strip()
            duration_min = 2.0
            topic = body

            if "|" in body:
                parts = [p.strip() for p in body.split("|", 1)]
                topic = parts[0]
                m = re.search(r"(\d+(?:[.,]\d+)?)", parts[1])
                if m:
                    duration_min = float(m.group(1).replace(",", "."))
            else:
                m = re.search(r"(\d+(?:[.,]\d+)?)\s*(?:p|phút|min)", body, flags=re.IGNORECASE)
                if m:
                    duration_min = float(m.group(1).replace(",", "."))
                    topic = re.sub(r"\d+(?:[.,]\d+)?\s*(?:p|phút|min)", "", body, flags=re.IGNORECASE).strip(" |-")

            if len(topic) < 3:
                return await self.send_to_admin(
                    "⚠️ Vui lòng nhập chủ đề! Ví dụ:\n/taovideo Tiệm sửa đồng hồ ký ức | 2p",
                    recipient_id=sender_id,
                )

            duration_min = max(1.0, min(3.0, duration_min))
            target_sec = int(round(duration_min * 60))
            est_scenes = max(12, min(32, int(round(target_sec / 5.5))))

            req = ProductionRequest(
                topic=topic,
                style="papercraft_3d",
                aspect_ratio="9:16",
                target_duration=target_sec,
                simulation_mode=True,
                fps=30,
                require_approval=False,
                created_via="zalo",
            )
            created = await start_job_cb(req)
            job_id = created["job_id"]
            reply = (
                f"🎬 ĐÃ NHẬN LỆNH SẢN XUẤT TỪ ZALO!\n"
                f"• Mã dự án: {job_id}\n"
                f"• Chủ đề: {topic}\n"
                f"• Thời lượng: {duration_min} phút (~{est_scenes} phân cảnh)\n"
                f"• Trạng thái: Đã chuyển cho 5 AI Agent trong Văn phòng 3D!\n"
                f"👉 Nhắn /baocao để kiểm tra tiến độ bất cứ lúc nào."
            )
            return await self.send_to_admin(reply, recipient_id=sender_id)

        # 2. /tuhanh or /autopilot (Bật/tắt chế độ Tự Hành Auto-Pilot)
        if (
            lower.startswith("/tuhanh")
            or lower.startswith("/autopilot")
            or "tự hành" in lower
            or "auto-pilot" in lower
        ):
            from ..autopilot import autopilot_manager

            if any(k in lower for k in ("tat", "tắt", "off", "stop", "dừng")):
                autopilot_manager.enabled = False
                registry.add_activity("autopilot", "Đã TẮT chế độ Tự Hành (Auto-Pilot) qua Zalo Bot.")
                return await self.send_to_admin(
                    "⏸️ ĐÃ TẮT CHẾ ĐỘ TỰ HÀNH (AUTO-PILOT)!\n"
                    "Công ty sẽ chỉ sản xuất khi Sếp giao lệnh thủ công.",
                    recipient_id=sender_id,
                )

            if any(k in lower for k in ("trangthai", "trạng thái", "status")):
                st = autopilot_manager.status_dict()
                state_vi = "🟢 ĐANG BẬT" if st.get("enabled") else "⚪ ĐANG TẮT"
                return await self.send_to_admin(
                    f"🤖 TRẠNG THÁI CHẾ ĐỘ TỰ HÀNH: {state_vi}\n"
                    f"• Chu kỳ tự động: mỗi {st.get('interval_minutes', 20)} phút\n"
                    f"• Ý tưởng gần nhất: {(st.get('selected_idea') or {}).get('topic', 'Chưa có')}",
                    recipient_id=sender_id,
                )

            autopilot_manager.enabled = True
            registry.add_activity("autopilot", "Đã BẬT chế độ Tự Hành (Auto-Pilot) qua Zalo Bot.")
            res = await autopilot_manager.trigger_autonomous_cycle(start_job_cb)
            if res and res.get("job_id"):
                idea_topic = (autopilot_manager.selected_idea or {}).get("topic", "Ý tưởng tự động")
                return await self.send_to_admin(
                    "🚀 ĐÃ BẬT CHẾ ĐỘ TỰ HÀNH (AUTO-PILOT)!\n"
                    f"• Ban Giám đốc đã họp & chốt ngay đề tài: {idea_topic}\n"
                    f"• Mã dự án: {res['job_id']}\n"
                    "• Chu kỳ tiếp theo sẽ tự chạy khi công ty rảnh.\n"
                    "👉 Nhắn /tuhanh tat nếu muốn tắt chế độ tự hành.",
                    recipient_id=sender_id,
                )
            return await self.send_to_admin(
                "🚀 ĐÃ BẬT CHẾ ĐỘ TỰ HÀNH (AUTO-PILOT)!\n"
                "Công ty sẽ tự nghĩ ý tưởng & sản xuất ngay khi hoàn tất tác vụ hiện tại.\n"
                "👉 Nhắn /tuhanh tat để tắt bất cứ lúc nào.",
                recipient_id=sender_id,
            )

        # 2b. /baocao or /trangthai
        if lower.startswith("/baocao") or lower.startswith("/trangthai") or "báo cáo" in lower or "trạng thái" in lower:
            report = self.build_status_report()
            return await self.send_to_admin(report, recipient_id=sender_id)

        # 3. /duyet [job_id]
        if lower.startswith("/duyet") or lower.startswith("duyệt"):
            parts = text.split()
            target_id = parts[1].strip() if len(parts) > 1 else None
            target_bus = None

            if target_id:
                target_bus = registry.get(target_id)
            else:
                for b in registry.all_buses():
                    if b.job.status in ("awaiting_script_approval", "awaiting_video_approval"):
                        target_bus = b
                        break

            if not target_bus:
                return await self.send_to_admin(
                    "ℹ️ Hiện không có dự án nào đang chờ phê duyệt (hoặc sai mã dự án).",
                    recipient_id=sender_id,
                )

            gate = target_bus.approve()
            if gate == "none":
                return await self.send_to_admin(
                    f"ℹ️ Dự án [{target_bus.job.job_id}] hiện không ở trạng thái chờ duyệt (Status: {target_bus.job.status}).",
                    recipient_id=sender_id,
                )

            gate_vi = "Kịch bản phân cảnh" if gate == "script" else "Video thành phẩm"
            registry.add_activity(
                "approval",
                f"Đã phê duyệt {gate_vi} cho dự án [{target_bus.job.job_id}] qua Zalo Bot.",
                job_id=target_bus.job.job_id,
            )
            return await self.send_to_admin(
                f"✅ ĐÃ PHÊ DUYỆT {gate_vi.upper()}!\n"
                f"• Mã dự án: {target_bus.job.job_id}\n"
                f"• Chủ đề: {target_bus.job.topic}\n"
                f"🚀 Các AI Agent đang tiếp tục xử lý bước kế tiếp!",
                recipient_id=sender_id,
            )

        # 3b. /khongduyet [job_id] | [lý do] or /tuchoi [job_id] | [lý do]
        if lower.startswith("/khongduyet") or lower.startswith("/tuchoi") or lower.startswith("không duyệt") or lower.startswith("từ chối"):
            body = re.sub(
                r"^(/khongduyet|/tuchoi|không duyệt|từ chối)\s*",
                "",
                text,
                flags=re.IGNORECASE,
            ).strip()
            target_id = None
            reason = ""
            if "|" in body:
                p0, p1 = [p.strip() for p in body.split("|", 1)]
                target_id = p0 or None
                reason = p1
            elif body:
                tokens = body.split(maxsplit=1)
                if tokens[0].startswith("studio_"):
                    target_id = tokens[0]
                    reason = tokens[1] if len(tokens) > 1 else ""
                else:
                    reason = body

            target_bus = registry.get(target_id) if target_id else None
            if not target_bus:
                for b in registry.all_buses():
                    if b.job.status in ("awaiting_script_approval", "awaiting_video_approval"):
                        target_bus = b
                        break

            if not target_bus:
                return await self.send_to_admin(
                    "ℹ️ Không tìm thấy dự án nào đang chờ phê duyệt để từ chối.",
                    recipient_id=sender_id,
                )

            target_bus.reject(reason or "Từ chối qua Zalo Bot")
            target_bus.persist()
            registry.add_activity(
                "approval",
                f"Đã TỪ CHỐI dự án [{target_bus.job.job_id}] qua Zalo. Lý do: {target_bus.job.rejection_reason}",
                job_id=target_bus.job.job_id,
            )

            # If admin provided revision feedback, automatically queue a revised rewrite!
            if reason and len(reason) >= 5:
                old = target_bus.job
                revised_req = ProductionRequest(
                    topic=f"{old.topic} (Chỉnh sửa: {reason})",
                    style=old.style,
                    aspect_ratio=old.aspect_ratio,
                    target_duration=old.target_duration,
                    simulation_mode=old.simulation_mode,
                    fps=30,
                    require_approval=old.require_approval,
                    created_via="zalo",
                )
                created = await start_job_cb(revised_req)
                return await self.send_to_admin(
                    f"❌ ĐÃ TỪ CHỐI DỰ ÁN [{old.job_id}]!\n"
                    f"• Lý do: {reason}\n"
                    f"🔄 Đã tự động giao Phòng Nội Dung viết lại bản mới: [{created['job_id']}]!",
                    recipient_id=sender_id,
                )

            return await self.send_to_admin(
                f"❌ ĐÃ TỪ CHỐI DỰ ÁN [{target_bus.job.job_id}]!\n"
                f"• Chủ đề: {target_bus.job.topic}\n"
                f"• Trạng thái: Đã chuyển sang Từ chối (có thể xóa trong giao diện Web).",
                recipient_id=sender_id,
            )

        # 3c. /huyduyet [job_id] — Hủy duyệt dự án đang ở Chờ phê duyệt (gỡ khỏi hàng chờ duyệt)
        if (
            lower.startswith("/huyduyet")
            or lower.startswith("hủy duyệt")
            or lower.startswith("huy duyet")
            or lower.startswith("/huy ")
            or lower == "/huy"
        ):
            parts = text.split()
            target_id = parts[1].strip() if len(parts) > 1 and parts[1].strip().startswith("studio_") else None
            target_bus = registry.get(target_id) if target_id else None
            if not target_bus:
                for b in registry.all_buses():
                    if b.job.status in ("awaiting_script_approval", "awaiting_video_approval"):
                        target_bus = b
                        break

            if not target_bus:
                return await self.send_to_admin(
                    "ℹ️ Hiện không có dự án nào trong danh sách Chờ phê duyệt để hủy duyệt.",
                    recipient_id=sender_id,
                )

            if target_bus.job.status not in ("awaiting_script_approval", "awaiting_video_approval"):
                return await self.send_to_admin(
                    f"ℹ️ Dự án [{target_bus.job.job_id}] không nằm trong Chờ phê duyệt (trạng thái: {target_bus.job.status}).",
                    recipient_id=sender_id,
                )

            gate_vi = "Kịch bản" if target_bus.job.status == "awaiting_script_approval" else "Video thành phẩm"
            target_bus.reject("Đã hủy duyệt từ Zalo Bot")
            target_bus.persist()
            registry.add_activity(
                "approval",
                f"Đã HỦY DUYỆT {gate_vi} dự án [{target_bus.job.job_id}] trong Chờ phê duyệt qua Zalo Bot.",
                job_id=target_bus.job.job_id,
            )
            return await self.send_to_admin(
                f"🚫 ĐÃ HỦY DUYỆT TRONG CHỜ PHÊ DUYỆT!\n"
                f"• Mã dự án: {target_bus.job.job_id}\n"
                f"• Mục hủy: {gate_vi}\n"
                f"• Chủ đề: {target_bus.job.topic}\n"
                f"✅ Dự án đã được gỡ khỏi hàng chờ phê duyệt.",
                recipient_id=sender_id,
            )

        # 4. /huongdan or greeting fallback
        return await self.send_to_admin(
            "🤖 Xin chào! Tôi là Bot điều hành AI Anime Studio.\n"
            "Bạn đã kết nối thành công (không cần HTTPS/ngrok)!\n\n"
            "Các lệnh điều khiển từ xa:\n"
            "1️⃣ /taovideo [chủ đề] | [1-3p]\n"
            "   VD: /taovideo Tiệm sửa đồng hồ ký ức | 2p\n"
            "2️⃣ /tuhanh [bat|tat] — Bật/tắt chế độ Tự Hành (Auto-Pilot)\n"
            "3️⃣ /baocao — Xem tiến độ 5 AI Agent & dự án chờ duyệt\n"
            "4️⃣ /duyet [mã_dự_án] — Phê duyệt kịch bản / video ngay trên Zalo\n"
            "5️⃣ /huyduyet [mã_dự_án] — Hủy duyệt dự án trong Chờ phê duyệt",
            recipient_id=sender_id,
        )


zalo_bot = ZaloBotService()
