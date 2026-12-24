import asyncio
import random
import time
from typing import Any, Awaitable, Callable, Dict, List, Optional

from .events import registry
from .models import ProductionRequest
from .zalo_bot.service import zalo_bot


GENRE_LABELS = {
    "healing_philosophy": "Truyện ngắn triết lý / Chữa lành sâu lắng",
    "urban_mystery": "Bí ẩn đô thị / Phá án tâm lý gọn gàng",
    "modern_fable": "Cổ tích hiện đại / Bài học cuộc sống",
    "humanist_scifi": "Khoa học viễn tưởng nhân văn (Sci-Fi ngắn)",
    "hidden_history": "Góc khuất lịch sử / Sự thật ít người biết",
}

BREAKTHROUGH_IDEA_BANK = [
    # 1. Truyện ngắn triết lý / Chữa lành sâu lắng
    {
        "genre": "healing_philosophy",
        "topic": "Tiệm sửa đồng hồ chỉ nhận sửa những ký ức bị vỡ lúc 2 giờ sáng",
        "hook": "Nếu có thể đổi một ký ức đau buồn lấy một đêm ngủ yên, bạn có dám bước vào tiệm đồng hồ này không?",
        "twist": "Người thợ già không hề xóa ký ức — ông chỉ ghép lại vết nứt bằng vàng để khách nhận ra nỗi đau ấy đã cứu lấy họ.",
        "duration_sec": 120,
    },
    {
        "genre": "healing_philosophy",
        "topic": "Chiếc ghế đá ở ga tàu cuối cùng nơi người ta để lại những lá thư chưa từng gửi",
        "hook": "Mỗi tối thứ Sáu, luôn có một phong bì trắng không ghi địa chỉ nằm lặng lẽ trên chiếc ghế đá cuối sân ga.",
        "twist": "Người âm thầm đọc và hồi âm suốt mười năm hóa ra chính là cậu bé từng đánh mất gia đình ở sân ga ấy.",
        "duration_sec": 150,
    },
    # 2. Bí ẩn đô thị / Phá án tâm lý gọn gàng
    {
        "genre": "urban_mystery",
        "topic": "Tầng 13 không tồn tại trong tòa chung cư cũ và cuộc gọi từ số máy đã hủy",
        "hook": "Thang máy dừng lại ở tầng 13 — dù bảng điều khiển chỉ có đúng 12 nút bấm.",
        "twist": "Căn hộ tầng 13 thực chất là phòng lưu trữ hồ sơ cũ, nơi nhân chứng cuối cùng giấu sự thật suốt 15 năm.",
        "duration_sec": 120,
    },
    {
        "genre": "urban_mystery",
        "topic": "Bức tranh giấy cắt trong bảo tàng thay đổi chi tiết mỗi khi có cơn mưa đêm",
        "hook": "Bảo vệ bảo tàng thề rằng chiếc đèn lồng trong bức tranh cắt giấy đêm qua nằm bên trái — sáng nay đã sang bên phải.",
        "twist": "Đó là mật mã ánh sáng do chính nghệ nhân tạo ra để chỉ nơi cất giữ bản di chúc thất lạc của dòng họ.",
        "duration_sec": 180,
    },
    # 3. Cổ tích hiện đại / Bài học cuộc sống
    {
        "genre": "modern_fable",
        "topic": "Cô Bé Lọ Lem thời đại mới và chiếc giày giấy phát sáng giữa thành phố không ngủ",
        "hook": "Không có bà tiên hay cỗ xe bí ngô — cô gái trẻ chỉ mang theo đôi giày tự cắt bằng giấy cứng bước vào đêm hội.",
        "twist": "Người nhặt được chiếc giày không phải hoàng tử, mà là vị kiến trúc sư đang tìm kiếm linh hồn sáng tạo bị đánh mất.",
        "duration_sec": 120,
    },
    {
        "genre": "modern_fable",
        "topic": "Người bán đèn lồng giấy không bao giờ bán chiếc đèn sáng nhất trong tiệm",
        "hook": "Một tỷ phú trả giá gấp trăm lần cho chiếc đèn lồng ở góc tiệm, nhưng ông lão vẫn mỉm cười lắc đầu.",
        "twist": "Chiếc đèn ấy không thắp bằng nến — nó được dán từ những mảnh giấy ước mơ của trẻ em trong xóm nghèo.",
        "duration_sec": 90,
    },
    # 4. Khoa học viễn tưởng nhân văn (Sci-Fi ngắn)
    {
        "genre": "humanist_scifi",
        "topic": "Chú robot dọn rác cuối cùng trên Trái Đất học cách gấp hạc giấy cho một bông hoa",
        "hook": "Năm 2140, khi con người đã rời khỏi thành phố hoang tàn, một chú robot cũ vẫn kiên trì che nắng cho một mầm xanh duy nhất.",
        "twist": "Con hạc giấy cuối cùng chú gấp lại vô tình kích hoạt tín hiệu vệ tinh, gọi cả phi thuyền loài người quay về nhà.",
        "duration_sec": 120,
    },
    {
        "genre": "humanist_scifi",
        "topic": "Trạm phát sóng gửi tin nhắn 30 giây về quá khứ nhưng chỉ được dùng một lần duy nhất",
        "hook": "Nếu chỉ có đúng 30 giây để nhắn về cho chính mình 10 năm trước, bạn sẽ nói gì?",
        "twist": "Nhân vật chính không chọn trúng số — anh chỉ nhắn một câu duy nhất để kịp ôm lấy người cha trước chuyến tàu cuối.",
        "duration_sec": 150,
    },
    # 5. Góc khuất lịch sử / Sự thật ít người biết
    {
        "genre": "hidden_history",
        "topic": "Người thợ làm bản đồ mù đã vẽ nên hải trình cứu sống cả đoàn tàu thế kỷ 18",
        "hook": "Ít ai biết tấm hải đồ chính xác nhất từng cứu sống ba trăm thủy thủ lại được khắc nổi bằng giấy bởi một người không nhìn thấy ánh sáng.",
        "twist": "Ông không vẽ bằng mắt — ông lắng nghe nhịp sóng, mùi muối biển và tiếng chim di cư suốt bốn mươi năm.",
        "duration_sec": 120,
    },
    {
        "genre": "hidden_history",
        "topic": "Bức thư mật giấu trong nếp gấp quạt giấy đã ngăn chặn một cuộc chiến tranh",
        "hook": "Một chiếc quạt giấy tưởng chừng vô hại trên bàn tiệc hoàng gia lại nắm giữ vận mệnh của hai vương quốc.",
        "twist": "Người đưa thư không phải gián điệp — mà là một nghệ nhân cắt giấy mong muốn con trai mình được trở về nhà bình an.",
        "duration_sec": 150,
    },
]


class AutonomousCEOManager:
    def __init__(self) -> None:
        self.enabled: bool = False
        self.interval_minutes: int = 15
        self.require_approval: bool = True
        self.last_run_at: float = 0.0
        self.proposed_ideas: List[Dict[str, Any]] = []
        self.selected_idea: Optional[Dict[str, Any]] = None
        self.last_job_id: Optional[str] = None
        self.used_topics: set[str] = set()

    def status_dict(self) -> Dict[str, Any]:
        return {
            "enabled": self.enabled,
            "interval_minutes": self.interval_minutes,
            "require_approval": self.require_approval,
            "last_run_at": self.last_run_at,
            "proposed_ideas": self.proposed_ideas,
            "selected_idea": self.selected_idea,
            "last_job_id": self.last_job_id,
        }

    def generate_ideas(self) -> List[Dict[str, Any]]:
        """Brainstorm 5 breakthrough ideas — 1 from each of the 5 emotional storytelling genres."""
        ideas = []
        genres = list(GENRE_LABELS.keys())
        for idx, g in enumerate(genres, start=1):
            candidates = [x for x in BREAKTHROUGH_IDEA_BANK if x["genre"] == g and x["topic"] not in self.used_topics]
            if not candidates:
                candidates = [x for x in BREAKTHROUGH_IDEA_BANK if x["genre"] == g]
            pick = random.choice(candidates)
            ideas.append(
                {
                    "id": idx,
                    "genre": g,
                    "genre_label": GENRE_LABELS[g],
                    "topic": pick["topic"],
                    "hook": pick["hook"],
                    "twist": pick["twist"],
                    "style": "papercraft_3d",
                    "duration_sec": pick["duration_sec"],
                    "trend_score": random.randint(89, 99),
                }
            )
        ideas.sort(key=lambda x: x["trend_score"], reverse=True)
        self.proposed_ideas = ideas
        return ideas

    async def trigger_autonomous_cycle(
        self,
        start_job_cb: Callable[[ProductionRequest], Awaitable[Dict[str, Any]]],
    ) -> Dict[str, Any]:
        ideas = self.generate_ideas()
        best = ideas[0]
        self.selected_idea = best
        self.used_topics.add(best["topic"])
        self.last_run_at = time.time()

        registry.add_activity(
            "system",
            f"[Auto-Pilot CEO] Phòng Nội Dung đề xuất 5 ý tưởng đột phá. GĐ Thân Thành Đạt & PGĐ Đỗ Đặng Thành đã chốt [{best['genre_label']}]: '{best['topic']}' ({best['duration_sec']/60:.1f}p • {best['trend_score']}/100)!",
        )

        req = ProductionRequest(
            topic=best["topic"],
            style="papercraft_3d",
            genre=best["genre"],  # type: ignore[arg-type]
            aspect_ratio="9:16",
            target_duration=best["duration_sec"],
            simulation_mode=True,
            fps=30,
            require_approval=self.require_approval,
            created_via="web",
        )
        created = await start_job_cb(req)
        self.last_job_id = created["job_id"]

        await zalo_bot.send_to_admin(
            f"🤖 AUTO-PILOT CEO — CHỐT Ý TƯỞNG PAPERCRAFT 3D!\n"
            f"• GĐ Thân Thành Đạt & PGĐ Đỗ Đặng Thành đã họp chọn từ 5 thể loại:\n"
            f"• Thể loại: {best['genre_label']}\n"
            f"• Chủ đề: {best['topic']} (Score: {best['trend_score']}/100)\n"
            f"• Thời lượng: {best['duration_sec']/60:.1f} phút (Papercraft 3D Diorama)\n"
            f"• Mã dự án: {created['job_id']}"
        )
        return {
            "job": created["job"],
            "autopilot": self.status_dict(),
        }


autopilot_manager = AutonomousCEOManager()


async def autopilot_background_loop(
    start_job_cb: Callable[[ProductionRequest], Awaitable[Dict[str, Any]]],
) -> None:
    while True:
        try:
            if autopilot_manager.enabled:
                buses = registry.all_buses()
                any_active = any(
                    b.job.status in ("running", "queued", "paused")
                    for b in buses
                )
                elapsed = time.time() - autopilot_manager.last_run_at
                if not any_active and elapsed >= autopilot_manager.interval_minutes * 60:
                    await autopilot_manager.trigger_autonomous_cycle(start_job_cb)
        except Exception:
            pass
        await asyncio.sleep(20)
