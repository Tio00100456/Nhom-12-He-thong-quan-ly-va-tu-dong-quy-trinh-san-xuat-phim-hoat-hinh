import asyncio
import json
import math
import re
from typing import Any, Dict, List, Optional
import httpx

from ..config import GEMINI_API_KEY, GEMINI_MODEL, OPENAI_API_KEY, OPENAI_MODEL, VOICE_MAP
from ..events import JobBus
from ..models import CharacterProfile, ProductionRequest, SceneSpec
from ..series_store import series_store
from ..settings_store import settings_store
from ..settings_store import settings_store


CHARACTER_TEMPLATES = {
    "fairy_tale_3d": [
        {
            "character_id": "minh",
            "name": "Minh",
            "role": "Nhân vật chính (Hero)",
            "voice": VOICE_MAP["hero"],
            "palette": {"skin": "#FDE4CC", "hair": "#3E2723", "shirt": "#3B82F6", "accent": "#FDE68A", "eyes": "#1E293B"},
        },
        {
            "character_id": "linh",
            "name": "Linh",
            "role": "Bạn đồng hành (Companion)",
            "voice": VOICE_MAP["companion"],
            "palette": {"skin": "#FFE7D4", "hair": "#6D2849", "shirt": "#EC4899", "accent": "#FEF08A", "eyes": "#312E81"},
        },
        {
            "character_id": "bac_hung",
            "name": "Bác Hùng",
            "role": "Người dẫn đường (Mentor)",
            "voice": VOICE_MAP["mentor"],
            "palette": {"skin": "#F2CCA8", "hair": "#94A3B8", "shirt": "#0F766E", "accent": "#FBBF24", "eyes": "#0F172A"},
        },
    ],
    "papercraft_3d": [
        {
            "character_id": "minh",
            "name": "Minh",
            "role": "Nhân vật chính (Paper Hero)",
            "voice": VOICE_MAP["hero"],
            "palette": {"skin": "#FDE4CC", "hair": "#3E2723", "shirt": "#D97706", "accent": "#FEF3C7", "eyes": "#23170E"},
        },
        {
            "character_id": "linh",
            "name": "Linh",
            "role": "Bạn đồng hành (Paper Companion)",
            "voice": VOICE_MAP["companion"],
            "palette": {"skin": "#FFE7D4", "hair": "#6D2849", "shirt": "#E11D48", "accent": "#FDE68A", "eyes": "#3B1D2E"},
        },
        {
            "character_id": "bac_hung",
            "name": "Bác Hùng",
            "role": "Người dẫn đường (Paper Mentor)",
            "voice": VOICE_MAP["mentor"],
            "palette": {"skin": "#F2CCA8", "hair": "#94A3B8", "shirt": "#0F766E", "accent": "#FBBF24", "eyes": "#1E293B"},
        },
    ],
    "cozy_anime": [
        {
            "character_id": "minh",
            "name": "Minh",
            "role": "Nhân vật chính (Hero)",
            "voice": VOICE_MAP["hero"],
            "palette": {"skin": "#FDE2C8", "hair": "#2B2D42", "shirt": "#3B82F6", "accent": "#FBBF24", "eyes": "#1E293B"},
        },
        {
            "character_id": "linh",
            "name": "Linh",
            "role": "Bạn đồng hành (Companion)",
            "voice": VOICE_MAP["companion"],
            "palette": {"skin": "#FFE5D0", "hair": "#6B2D5C", "shirt": "#EC4899", "accent": "#38BDF8", "eyes": "#312E81"},
        },
        {
            "character_id": "bac_hung",
            "name": "Bác Hùng",
            "role": "Người dẫn đường (Mentor)",
            "voice": VOICE_MAP["mentor"],
            "palette": {"skin": "#F3C9A8", "hair": "#94A3B8", "shirt": "#0F766E", "accent": "#F59E0B", "eyes": "#0F172A"},
        },
    ],
    "flat_cartoon": [
        {
            "character_id": "minh",
            "name": "Minh",
            "role": "Nhân vật chính (Hero)",
            "voice": VOICE_MAP["hero"],
            "palette": {"skin": "#FFDCB8", "hair": "#1F2937", "shirt": "#EF4444", "accent": "#FACC15", "eyes": "#111827"},
        },
        {
            "character_id": "linh",
            "name": "Linh",
            "role": "Bạn đồng hành (Companion)",
            "voice": VOICE_MAP["companion"],
            "palette": {"skin": "#FFE4C8", "hair": "#92400E", "shirt": "#10B981", "accent": "#FDE047", "eyes": "#1F2937"},
        },
        {
            "character_id": "bac_hung",
            "name": "Bác Hùng",
            "role": "Người dẫn đường (Mentor)",
            "voice": VOICE_MAP["mentor"],
            "palette": {"skin": "#EAC096", "hair": "#CBD5E1", "shirt": "#6366F1", "accent": "#FB923C", "eyes": "#0F172A"},
        },
    ],
    "mystery_noir": [
        {
            "character_id": "minh",
            "name": "Minh",
            "role": "Thám tử trẻ (Hero)",
            "voice": VOICE_MAP["hero"],
            "palette": {"skin": "#F5D6BA", "hair": "#18181B", "shirt": "#334155", "accent": "#F59E0B", "eyes": "#09090B"},
        },
        {
            "character_id": "linh",
            "name": "Linh",
            "role": "Nhà báo điều tra (Companion)",
            "voice": VOICE_MAP["companion"],
            "palette": {"skin": "#FBE0C8", "hair": "#451A03", "shirt": "#991B1B", "accent": "#FDE68A", "eyes": "#1C1917"},
        },
        {
            "character_id": "bac_hung",
            "name": "Bác Hùng",
            "role": "Người giữ bí mật (Mentor)",
            "voice": VOICE_MAP["mentor"],
            "palette": {"skin": "#E5BE9E", "hair": "#9CA3AF", "shirt": "#1E293B", "accent": "#38BDF8", "eyes": "#0F172A"},
        },
    ],
    "cyberpunk_2d": [
        {
            "character_id": "minh",
            "name": "Minh",
            "role": "Kỹ sư trẻ (Hero)",
            "voice": VOICE_MAP["hero"],
            "palette": {"skin": "#F8D8BE", "hair": "#0EA5E9", "shirt": "#1E1B4B", "accent": "#22D3EE", "eyes": "#06B6D4"},
        },
        {
            "character_id": "linh",
            "name": "Linh",
            "role": "Hacker đồng hành (Companion)",
            "voice": VOICE_MAP["companion"],
            "palette": {"skin": "#FFE2CA", "hair": "#D946EF", "shirt": "#312E81", "accent": "#F43F5E", "eyes": "#E879F9"},
        },
        {
            "character_id": "bac_hung",
            "name": "Bác Hùng",
            "role": "Kiến trúc sư AI (Mentor)",
            "voice": VOICE_MAP["mentor"],
            "palette": {"skin": "#E8C1A0", "hair": "#E2E8F0", "shirt": "#0F172A", "accent": "#A3E635", "eyes": "#84CC16"},
        },
    ],
}


COLOR_LIGHTING_BIBLES: Dict[str, Dict[str, str]] = {
    "healing_philosophy": {
        "name": "Warm Amber & Ivory Cardstock",
        "palette": "warm ivory cream, honey amber, soft terracotta, antique gold foil",
        "lighting": "soft golden hour rim lighting through layered paper cutouts, cozy studio warmth",
        "paper": "handcrafted matte cotton cardstock with delicate visible paper fibers",
    },
    "urban_mystery": {
        "name": "Twilight Indigo & Streetlamp Gold",
        "palette": "deep midnight navy paper, slate blue, warm streetlamp amber, foggy silver",
        "lighting": "dramatic rim lighting from miniature paper streetlamps, crisp deep paper shadows",
        "paper": "heavyweight textured charcoal and midnight cardstock layers",
    },
    "modern_fable": {
        "name": "Enchanted Rose, Emerald & Gold Foil",
        "palette": "warm blush rose, emerald forest paper, cream parchment, shimmering gold accents",
        "lighting": "magical lantern glow and warm sunbeams filtering through cutout silhouettes",
        "paper": "intricate layered storybook cardstock with hand-cut scalloped edges",
    },
    "humanist_scifi": {
        "name": "Copper Sunset & Cyan Starlight Paper",
        "palette": "warm copper orange, muted teal paper, cream white, soft glowing cyan stars",
        "lighting": "cinematic sunset rim light contrasting with soft luminous paper bokeh",
        "paper": "precision laser-cut matte art cardstock with crisp layered depth",
    },
    "hidden_history": {
        "name": "Sepia Parchment & Heritage Bronze",
        "palette": "aged parchment cream, sepia brown, heritage crimson, burnished bronze",
        "lighting": "warm candlelight rim illumination casting rich shadow theater depth",
        "paper": "vintage handmade deckle-edge paper and layered craft cardboard",
    },
}


def _extract_json_array(text: str) -> Optional[List[Dict[str, Any]]]:
    cleaned = text.strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    try:
        data = json.loads(cleaned)
        if isinstance(data, list):
            return data
        if isinstance(data, dict):
            for val in data.values():
                if isinstance(val, list) and val and isinstance(val[0], dict):
                    return val
    except Exception:
        match = re.search(r"\[.*\]", cleaned, re.DOTALL)
        if match:
            try:
                data = json.loads(match.group(0))
                if isinstance(data, list):
                    return data
            except Exception:
                return None
    return None


def _build_llm_story_prompt(req: ProductionRequest, scene_count: int, bible: Dict[str, str]) -> str:
    avg_dur = round(req.target_duration / scene_count, 1)
    return f"""
Bạn là Đạo diễn Biên kịch chuyên viết phim ngắn Papercraft 3D Diorama (1–3 phút, khung dọc 9:16) cho AI Anime Studio.
Chủ đề: "{req.topic}"
Thể loại: {req.genre}
Tổng thời lượng: {req.target_duration} giây — CHÍNH XÁC {scene_count} phân cảnh (trung bình {avg_dur} giây/cảnh).
Bảng màu & Ánh sáng chủ đạo (Color Bible): {bible['palette']} | {bible['lighting']}.

YÊU CẦU BẮT BUỘC:
1. Sáng tác MỘT câu chuyện HOÀN TOÀN MỚI bám sát 100% chủ đề "{req.topic}" (KHÔNG dùng lại tên nhân vật hay cốt truyện mẫu cũ).
2. Cấu trúc 1–3 phút chuẩn điện ảnh:
   - Cảnh 1–2 (Hook 10s): Mở bằng nghịch lý, câu hỏi ám ảnh hoặc hình ảnh cắt giấy gây tò mò ngay lập tức.
   - Thân bài: Phát triển tình tiết chặt chẽ, có 1 Plot Twist bất ngờ ở khoảng cảnh {int(scene_count * 0.65)}.
   - Kết thúc: Trọn vẹn, cảm xúc lắng đọng, KHÔNG bỏ lửng.
3. Chèn tự nhiên các thẻ nhịp điệu giọng kể vào `dialogue_vi`: `[whisper/soft]`, `[intense]`, `[pause_short]`, `[pause_dramatic]`.
4. MỖI cảnh phải có `background_prompt` bằng TIẾNG ANH cực kỳ cụ thể (25–40 từ), mô tả rõ nhân vật chính nhất quán ngoại hình + hành động + bối cảnh của đúng cảnh đó (KHÔNG chung chung).

Trả về DUY NHẤT một mảng JSON hợp lệ gồm đúng {scene_count} phần tử, mỗi phần tử có cấu trúc:
{{
  "scene_id": 1,
  "chapter": "Mở đầu — Hook 10 giây | Phát triển — Cao trào | Bước ngoặt — Plot Twist | Kết thúc — Lắng đọng",
  "duration": {avg_dur},
  "background_theme": "sunrise_city | cozy_room | misty_forest | secret_workshop | stormy_rooftop | starry_hill | golden_bridge | neon_alley",
  "background_prompt": "Concrete English visual description of the exact scene and consistent papercraft character",
  "character_id": "minh | linh | bac_hung",
  "character_name": "Tên nhân vật phù hợp với câu chuyện",
  "character_pose": "happy | sad | shocked | talking | determined | thinking",
  "dialogue_vi": "Câu thoại tiếng Việt giàu cảm xúc (12-18 từ, có thể kèm [whisper/soft], [pause_short], [pause_dramatic])",
  "dialogue_en": "Natural English subtitle translation (no bracket tags)",
  "camera_motion": "zoom_in | zoom_out | pan_left | pan_right | static_drift",
  "sfx": "whoosh | sparkle | heartbeat | chime | rain | footsteps | dramatic_hit | none",
  "voice_emotion": "warm | excited | tense | emotional | inspiring",
  "framing_mode": "character_center | character_corner_with_scenery | broll_fullscreen",
  "bgm_mood": "calm | mystery | intense | emotional"
}}
"""


async def _call_gemini_script(req: ProductionRequest, scene_count: int, bible: Dict[str, str]) -> Optional[List[Dict[str, Any]]]:
    api_key = str(settings_store.get("gemini_api_key", "")).strip() or GEMINI_API_KEY
    if not api_key:
        return None
    prompt = _build_llm_story_prompt(req, scene_count, bible)
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.85, "responseMimeType": "application/json"},
    }
    models_to_try = list(dict.fromkeys([GEMINI_MODEL, "gemini-3.5-flash-lite", "gemini-flash-lite-latest"]))
    async with httpx.AsyncClient(timeout=55.0) as client:
        for model in models_to_try:
            try:
                url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
                resp = await client.post(url, json=payload)
                resp.raise_for_status()
                body = resp.json()
                text = body["candidates"][0]["content"]["parts"][0]["text"]
                parsed = _extract_json_array(text)
                if parsed:
                    return parsed
            except Exception:
                continue
    return None


async def _call_openai_script(req: ProductionRequest, scene_count: int, bible: Dict[str, str]) -> Optional[List[Dict[str, Any]]]:
    api_key = str(settings_store.get("openai_api_key", "")).strip() or OPENAI_API_KEY
    if not api_key:
        return None
    prompt = _build_llm_story_prompt(req, scene_count, bible)
    try:
        async with httpx.AsyncClient(timeout=45.0) as client:
            resp = await client.post(
                "https://api.openai.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {api_key}"},
                json={
                    "model": OPENAI_MODEL,
                    "messages": [
                        {"role": "system", "content": "Return ONLY a valid JSON array with no markdown."},
                        {"role": "user", "content": prompt},
                    ],
                    "temperature": 0.85,
                },
            )
            resp.raise_for_status()
            text = resp.json()["choices"][0]["message"]["content"]
            return _extract_json_array(text)
    except Exception:
        return None


async def _call_pollinations_free_llm(req: ProductionRequest, scene_count: int, bible: Dict[str, str]) -> Optional[List[Dict[str, Any]]]:
    """Free zero-API-key LLM so EVERY topic gets a 100% original script."""
    prompt = _build_llm_story_prompt(req, scene_count, bible)
    # shortcut: Pollinations free tier allows 1 text call/45s; upgrade by setting GEMINI_API_KEY or OPENAI_API_KEY
    for attempt in range(2):
        try:
            async with httpx.AsyncClient(timeout=75.0) as client:
                resp = await client.post(
                    "https://text.pollinations.ai/",
                    headers={"Content-Type": "application/json"},
                    json={
                        "messages": [
                            {"role": "system", "content": "Return ONLY a valid JSON array. No prose, no markdown fences."},
                            {"role": "user", "content": prompt},
                        ],
                        "jsonMode": True,
                        "temperature": 0.85,
                    },
                )
                if resp.status_code in (402, 429) and attempt == 0:
                    m = re.search(r"after\s+(\d+)s", resp.text)
                    wait_s = min(48, int(m.group(1)) + 2) if m else 46
                    await asyncio.sleep(wait_s)
                    continue
                resp.raise_for_status()
                raw = resp.text.strip()
                parsed = _extract_json_array(raw)
                if parsed:
                    return parsed
        except Exception:
            if attempt == 0:
                await asyncio.sleep(3)
    return None


def _infer_story_world(topic: str, genre: str) -> str:
    low = topic.lower()
    if any(k in low for k in ("bí ẩn", "án", "thám tử", "đêm", "mất tích", "ma", "đô thị", "sát", "manh mối")):
        return "urban_mystery"
    if any(k in low for k in ("vũ trụ", "robot", "ai ", "tương lai", "hành tinh", "209", "210", "tàu không gian", "khoa học")):
        return "humanist_scifi"
    if any(k in low for k in ("mèo", "chó", "lọ lem", "cổ tích", "công chúa", "hoàng tử", "khu rừng", "phép màu", "thú", "chim")):
        return "modern_fable"
    if any(k in low for k in ("lịch sử", "cổ đại", "triều đại", "vua", "chiến tranh", "di vật", "thế kỷ", "cổ vật")):
        return "hidden_history"
    if genre in COLOR_LIGHTING_BIBLES:
        return genre
    return "healing_philosophy"


def _extract_topic_visual_en(topic: str) -> str:
    low = topic.lower()
    cues: List[str] = []
    mapping = [
        (("mèo", "cat"), "a cute handcrafted papercraft tabby cat"),
        (("chó", "cún", "dog"), "a loyal handcrafted papercraft puppy"),
        (("lọ lem", "công chúa", "váy"), "a young paper-cut princess in a sparkling layered gown"),
        (("hội an", "phố cổ", "đèn lồng"), "ancient Hoi An wooden houses glowing with warm paper lanterns"),
        (("biển", "đại dương", "thuyền", "đảo"), "layered turquoise ocean waves and a paper wooden boat"),
        (("rừng", "cây", "núi"), "deep layered emerald forest pines and misty paper hills"),
        (("vũ trụ", "hành tinh", "sao", "phi hành"), "starry paper cosmos with ringed planets and floating starlight"),
        (("robot", "máy", "tương lai", "ai"), "a gentle glowing brass-and-paper companion robot in a futuristic city"),
        (("đồng hồ", "thời gian", "tiệm"), "an antique paper clockmaker workshop with golden gears"),
        (("cà phê", "quán", "trà", "mưa"), "a cozy rain-streaked paper coffee shop glowing at dusk"),
        (("sách", "thư viện", "thư", "nhật ký"), "a towering paper library filled with floating vintage letters"),
        (("chuông", "chìa khóa", "kho báu", "bản đồ"), "a glowing brass relic resting on a folded paper map"),
        (("tàu", "ga", "chuyến", "đường ray"), "a vintage paper night train gliding under warm streetlamps"),
        (("lịch sử", "cổ đại", "đền", "cung điện"), "an ancient courtyard temple with carved paper arches"),
    ]
    for keys, en in mapping:
        if any(k in low for k in keys):
            cues.append(en)
    return ", ".join(cues[:3]) if cues else "an atmospheric miniature storybook town crafted from layered cardstock"


def _build_procedural_story(req: ProductionRequest, scene_count: int) -> List[Dict[str, Any]]:
    """
    Topic-aware 5-world fallback storyteller (used only when no LLM API key is set and free LLM is unavailable).
    Generates distinct casts, narratives, and concrete English visual prompts per topic/genre.
    """
    import hashlib

    topic = req.topic.strip()
    short_topic = topic if len(topic) <= 56 else topic[:53] + "..."
    avg_dur = round(req.target_duration / scene_count, 2)
    world = _infer_story_world(topic, req.genre)
    topic_seed = int(hashlib.md5(topic.lower().encode("utf-8")).hexdigest()[:8], 16)
    visual_anchor = _extract_topic_visual_en(topic)
    bible = COLOR_LIGHTING_BIBLES.get(world, COLOR_LIGHTING_BIBLES["healing_philosophy"])

    # 5 distinct story worlds (cast + 14 concrete beats each) so different topics NEVER repeat Minh/Linh/Bác Hùng
    worlds: Dict[str, Dict[str, Any]] = {
        "healing_philosophy": {
            "cast": [("minh", "An"), ("linh", "Vy"), ("bac_hung", "Ông Tư")],
            "char_en": {
                "minh": "a gentle paper-cut young traveler in a cream linen coat",
                "linh": "a warm paper-cut barista girl holding a steaming paper teacup",
                "bac_hung": "a kind elderly paper-cut craftsman with round spectacles",
            },
            "beats": [
                ("cozy_room", 0, "thinking", "zoom_in", "chime", "warm",
                 f"[whisper/soft] Giữa nhịp sống vội vã, mấy ai từng dừng lại nghe câu chuyện về {short_topic}? [pause_short]",
                 f"Amid the rush of life, who pauses to listen to the story of {short_topic}?",
                 f"quiet dawn window overlooking {visual_anchor}, warm sunlit paper dust"),
                ("sunrise_city", 0, "talking", "pan_right", "footsteps", "warm",
                 "Con hẻm nhỏ cuối phố sáng nay yên ắng lạ thường, chỉ còn mùi gỗ ẩm và tiếng chuông gió khẽ rung.",
                 "The quiet alley smelled of damp wood and soft wind chimes this morning.",
                 f"narrow sunlit paper street leading toward {visual_anchor}, layered rooftops"),
                ("cozy_room", 1, "happy", "zoom_in", "chime", "warm",
                 f"Chào bạn, ngồi xuống uống chén trà ấm đã. Mọi người ghé đây đều mang theo một nỗi lòng về {short_topic}.",
                 f"Welcome, have a warm cup of tea. Everyone who visits carries a quiet wish about {short_topic}.",
                 f"warm paper cafe interior with glowing amber lamps and {visual_anchor}"),
                ("cozy_room", 0, "sad", "static_drift", "rain", "emotional",
                 "Tôi từng chạy mãi theo những mục tiêu lớn lao, đến lúc ngoảnh lại mới thấy lòng mình trống rỗng.",
                 "I chased grand ambitions for years, only to look back and feel hollow inside.",
                 "raindrops on a layered paper windowpane, soft blue twilight shadows"),
                ("secret_workshop", 2, "talking", "zoom_out", "chime", "warm",
                 "Ông Tư đặt xuống bàn một mảnh giấy gấp cũ kỹ và mỉm cười: điều ta tìm chưa bao giờ ở nơi xa xôi.",
                 "Old Master Tu placed a folded paper keepsake on the table: what we seek is never far.",
                 f"artisan paper desk covered in folded origami cranes and {visual_anchor}"),
                ("misty_forest", 0, "thinking", "pan_left", "footsteps", "warm",
                 "Bước chậm lại trên con đường rợp bóng cây, từng ký ức tưởng đã quên bỗng ùa về rõ mồn một.",
                 "Walking slowly beneath layered trees, forgotten memories returned in vivid detail.",
                 f"peaceful paper park path with falling golden leaves near {visual_anchor}"),
                ("golden_bridge", 1, "talking", "pan_right", "sparkle", "warm",
                 "Nhìn kìa, khi ta ngừng so sánh mình với người khác, cả bầu trời chiều bỗng dịu dàng đến lạ.",
                 "Look how gentle the evening sky becomes the moment we stop comparing ourselves.",
                 f"warm sunset paper footbridge arched over calm glowing water and {visual_anchor}"),
                ("stormy_rooftop", 0, "sad", "zoom_in", "rain", "emotional",
                 "[intense] Nhưng rồi cơn mưa chiều bất chợt ập xuống, cuốn trôi bản ghi chép mà tôi cất giữ bấy lâu! [pause_short]",
                 "Then a sudden evening downpour swept away the notebook I had guarded for years!",
                 "sudden paper rainstorm over twilight rooftops, swirling paper pages in the wind"),
                ("cozy_room", 2, "determined", "zoom_in", "dramatic_hit", "inspiring",
                 f"[intense] Sự thật về {short_topic} không nằm trên trang giấy ướt kia — mà nằm ở cách bạn chọn bước tiếp! [pause_dramatic]",
                 f"The truth of {short_topic} was never on wet paper — it lives in how you choose to move forward!",
                 f"dramatic warm lantern glow cutting through paper rain shadows around {visual_anchor}"),
                ("starry_hill", 0, "happy", "zoom_out", "sparkle", "warm",
                 "[whisper/soft] Tôi hít một hơi thật sâu. Hóa ra buông bỏ áp lực không phải là thua cuộc, mà là tự do. [pause_short]",
                 "I took a deep breath. Letting go of pressure was never defeat — it was freedom.",
                 f"clearing twilight sky over {visual_anchor} with warm golden paper stars"),
                ("sunrise_city", 1, "happy", "pan_left", "chime", "warm",
                 "Sáng hôm sau, khung cửa sổ lại mở ra đón nắng mới, và nụ cười trên môi đã nhẹ nhõm hơn xưa rất nhiều.",
                 "The next morning, sunlight poured through the window onto a lighter, calmer heart.",
                 f"bright morning paper balcony with potted flowers overlooking {visual_anchor}"),
                ("starry_hill", 0, "happy", "zoom_out", "chime", "emotional",
                 f"[whisper/soft] Mong rằng câu chuyện về {short_topic} hôm nay sẽ giữ cho lòng bạn một góc nhỏ thật bình yên. [pause_dramatic]",
                 f"May this story of {short_topic} leave a quiet corner of peace inside your heart.",
                 f"serene wide diorama of {visual_anchor} glowing softly under warm twilight"),
            ],
        },
        "urban_mystery": {
            "cast": [("minh", "Nam"), ("linh", "Chi"), ("bac_hung", "Thanh tra Khải")],
            "char_en": {
                "minh": "a sharp-eyed paper-cut detective in a dark navy trench coat",
                "linh": "a clever paper-cut journalist carrying a miniature paper camera",
                "bac_hung": "a seasoned paper-cut inspector holding a glowing flashlight",
            },
            "beats": [
                ("neon_alley", 0, "thinking", "zoom_in", "heartbeat", "tense",
                 f"[whisper/soft] Lúc 2 giờ sáng, một tín hiệu lạ liên quan đến {short_topic} bất ngờ phát ra giữa thành phố tắt đèn. [pause_dramatic]",
                 f"At 2 AM, an impossible clue tied to {short_topic} echoed through the sleeping city.",
                 f"moody midnight paper alleyway lit by teal streetlamps around {visual_anchor}"),
                ("neon_alley", 1, "shocked", "pan_right", "whoosh", "tense",
                 "Nam ơi, xem bức ảnh tôi vừa chụp được này! Cánh cửa tầng hầm đó vốn đã bị niêm phong suốt mười năm!",
                 "Nam, look at this photo! That basement door had been sealed shut for ten years!",
                 f"noir paper street corner with dramatic cyan shadows and {visual_anchor}"),
                ("cozy_room", 0, "determined", "zoom_in", "chime", "tense",
                 "Mọi nhân chứng đều kể cùng một chi tiết — nhưng chính sự trùng khớp hoàn hảo đó lại đáng ngờ nhất.",
                 "Every witness gave the exact same detail — and that perfection is the biggest red flag.",
                 "detective pinboard crafted from layered cardstock with red paper threads and clues"),
                ("secret_workshop", 2, "talking", "zoom_out", "footsteps", "tense",
                 f"Thanh tra Khải hạ giọng: hồ sơ cũ về {short_topic} từng bị ai đó xé mất đúng trang cuối cùng.",
                 f"Inspector Khai lowered his voice: someone tore out the final page of the {short_topic} file.",
                 f"dim paper archive room with tall filing cabinets and glowing desk lamp near {visual_anchor}"),
                ("misty_forest", 1, "thinking", "pan_left", "rain", "tense",
                 "Lần theo dấu vết trong màn mưa phùn, chúng tôi phát hiện một chiếc hộp thiếc giấu sau bức tường rêu.",
                 "Following the trail through cold drizzle, we found a hidden tin box behind a mossy wall.",
                 f"misty midnight courtyard with wet paper cobblestones and {visual_anchor}"),
                ("stormy_rooftop", 0, "shocked", "zoom_in", "heartbeat", "tense",
                 "Khoan đã! Ánh đèn pin vừa quét qua mái nhà đối diện — có người đang theo dõi từng bước đi của ta!",
                 "Wait! A flashlight just swept the opposite roof — someone is watching our every move!",
                 "rainy paper rooftop silhouette with dramatic lightning glow over city skyline"),
                ("neon_alley", 1, "determined", "pan_right", "footsteps", "excited",
                 "Đừng để hắn chạy thoát! Mật mã trên chiếc hộp kia chính là tọa độ của căn phòng bí mật!",
                 "Don't let them slip away! The cipher on that box points straight to the hidden room!",
                 f"narrow paper stairwell descending into glowing shadows near {visual_anchor}"),
                ("secret_workshop", 0, "shocked", "zoom_in", "dramatic_hit", "tense",
                 f"[intense] Cánh cửa bật mở — nhưng kẻ đứng sau {short_topic} hoàn toàn không phải người ta nghi ngờ! [pause_dramatic]",
                 f"The door swung open — and the mastermind behind {short_topic} was nobody we suspected!",
                 f"dramatic backlit paper chamber revealing a hidden clockwork ledger and {visual_anchor}"),
                ("stormy_rooftop", 2, "talking", "static_drift", "rain", "emotional",
                 "Hóa ra tất cả manh mối được cố tình để lại không phải để che giấu tội ác, mà để bảo vệ một nhân chứng vô tội.",
                 "Every clue was planted not to hide a crime, but to protect an innocent witness.",
                 "quieting storm clouds parting over a detailed layered paper city skyline"),
                ("golden_bridge", 0, "thinking", "pan_left", "chime", "warm",
                 "[whisper/soft] Khi bức màn sự thật khép lại, thành phố ngoài kia vừa kịp đón tia nắng đầu tiên của ngày mới. [pause_short]",
                 "As the truth settled, the first golden rays of dawn touched the silent city.",
                 f"dawn breaking over a layered paper bridge and {visual_anchor}"),
                ("sunrise_city", 1, "happy", "zoom_out", "sparkle", "warm",
                 f"[whisper/soft] Vụ án về {short_topic} đã có lời giải trọn vẹn — nhưng bài học về lòng tin thì còn mãi. [pause_dramatic]",
                 f"The mystery of {short_topic} is finally solved — leaving a lasting lesson in trust.",
                 f"crisp morning cityscape diorama with {visual_anchor} bathed in warm gold"),
            ],
        },
        "modern_fable": {
            "cast": [("minh", "Bé Na"), ("linh", "Bông"), ("bac_hung", "Bà Ngoại")],
            "char_en": {
                "minh": "a curious little paper-cut child in a warm knitted scarf",
                "linh": "a playful paper-cut companion creature with bright expressive eyes",
                "bac_hung": "a warm storybook paper-cut grandmother with a glowing lantern",
            },
            "beats": [
                ("sunrise_city", 0, "thinking", "zoom_in", "chime", "warm",
                 f"[whisper/soft] Ngày xửa ngày nay, có một phép màu nho nhỏ bắt đầu từ câu chuyện {short_topic}. [pause_short]",
                 f"Once upon a modern day, a tiny miracle began with {short_topic}.",
                 f"enchanted storybook paper neighborhood featuring {visual_anchor} in warm golden light"),
                ("cozy_room", 1, "happy", "pan_right", "sparkle", "excited",
                 "Chiếc chuông nhỏ khẽ reo leng keng, như đang rủ chúng tôi bước vào một chuyến phiêu lưu kỳ diệu.",
                 "A tiny bell chimed softly, inviting us into an unforgettable little adventure.",
                 f"whimsical paper craft room with glowing paper stars and {visual_anchor}"),
                ("misty_forest", 0, "talking", "pan_left", "footsteps", "warm",
                 "Đi qua con phố nhỏ phủ đầy hoa giấy, mỗi góc tường đều cất giữ một mẩu chuyện đáng yêu.",
                 "Passing lanes draped in paper blossoms, every corner held a charming secret.",
                 f"colorful layered paper lane with lantern arches and {visual_anchor}"),
                ("secret_workshop", 2, "talking", "zoom_out", "chime", "warm",
                 f"Bà Ngoại nhẹ nhàng dặn: muốn tìm thấy điều đẹp nhất trong {short_topic}, phải nhìn bằng trái tim biết sẻ chia.",
                 f"Grandmother whispered: to find the treasure in {short_topic}, look with a generous heart.",
                 f"cozy storybook porch with warm lantern light and {visual_anchor}"),
                ("golden_bridge", 1, "excited" if False else "happy", "zoom_in", "sparkle", "excited",
                 "Nhìn kìa! Dưới ánh đèn lồng lung linh, những mảnh giấy gấp đang xếp thành một con đường phát sáng!",
                 "Look! Beneath the glowing lanterns, folded paper scraps formed a shimmering path!",
                 f"magical paper bridge glowing with warm amber reflections and {visual_anchor}"),
                ("stormy_rooftop", 0, "sad", "static_drift", "rain", "emotional",
                 "[intense] Nhưng một cơn gió lớn chợt thổi qua, làm món kỷ vật quý giá rơi mất vào bóng tối! [pause_short]",
                 "Suddenly a fierce gust swept through, carrying the precious keepsake into the dark!",
                 "swirling twilight paper wind blowing golden leaves across miniature roofs"),
                ("misty_forest", 1, "determined", "pan_right", "footsteps", "inspiring",
                 "Đừng khóc nhé! Dù trời đã tối, chúng mình cùng thắp chiếc đèn giấy này lên và tìm đến cùng!",
                 "Don't cry! Even in the dark, we will light this paper lantern and search together!",
                 f"tiny warm glowing lantern illuminating a deep layered paper path near {visual_anchor}"),
                ("golden_bridge", 0, "shocked", "zoom_in", "dramatic_hit", "excited",
                 f"[intense] Và thật bất ngờ — món quà lớn nhất của {short_topic} lại đang chờ ngay nơi ta từng giúp một người bạn nhỏ! [pause_dramatic]",
                 f"And unbelievably — the greatest gift of {short_topic} waited right where we had helped a friend!",
                 f"radiant golden paper reveal lighting up {visual_anchor} with warm sparkles"),
                ("starry_hill", 2, "happy", "zoom_out", "sparkle", "warm",
                 "[whisper/soft] Phép màu ngoài đời thật không cần đũa thần, mà được tạo nên từ những điều tử tế nhỏ bé nhất. [pause_short]",
                 "Real-life magic needs no wand — it is built from the smallest acts of kindness.",
                 f"dreamy starry paper sky arching over {visual_anchor} with floating fireflies"),
                ("sunrise_city", 0, "happy", "zoom_out", "chime", "emotional",
                 f"[whisper/soft] Câu chuyện về {short_topic} khép lại trong tiếng cười ấm áp, dịu dàng như một cái ôm. [pause_dramatic]",
                 f"The fable of {short_topic} closes in warm laughter, gentle as a hug.",
                 f"storybook finale diorama of {visual_anchor} glowing in pastel sunrise colors"),
            ],
        },
        "humanist_scifi": {
            "cast": [("minh", "Kiên"), ("linh", "Aria"), ("bac_hung", "Tiến sĩ Lâm")],
            "char_en": {
                "minh": "a paper-cut orbital engineer in a clean white-and-cyan spacesuit",
                "linh": "a glowing holographic paper-cut AI companion with delicate origami wings",
                "bac_hung": "a wise paper-cut mission director beside layered holographic dials",
            },
            "beats": [
                ("starry_hill", 0, "thinking", "zoom_in", "chime", "tense",
                 f"[whisper/soft] Năm 2094, trạm quỹ đạo nhận được một thông điệp kỳ lạ mang tên {short_topic}. [pause_dramatic]",
                 f"In 2094, the orbital station received an impossible signal titled {short_topic}.",
                 f"layered paper orbital window overlooking deep indigo cosmos and {visual_anchor}"),
                ("secret_workshop", 1, "shocked", "pan_right", "sparkle", "excited",
                 "Kiên ơi, toàn bộ dữ liệu đo được đều mang nhịp tim của con người — điều vốn không thể tồn tại ngoài chân không!",
                 "Kien, the telemetry carries a human heartbeat — impossible in the vacuum of space!",
                 f"futuristic paper-cut control deck with glowing cyan paper rings and {visual_anchor}"),
                ("secret_workshop", 2, "talking", "zoom_out", "whoosh", "tense",
                 f"Tiến sĩ Lâm nhìn màn hình trầm ngâm: dự án {short_topic} từng được gửi đi cách đây năm mươi năm.",
                 f"Dr. Lam stared at the screen: project {short_topic} was launched fifty years ago.",
                 "layered paper holographic star map floating above a metallic cardstock console"),
                ("neon_alley", 0, "determined", "pan_left", "footsteps", "inspiring",
                 "Tôi bước vào khoang kết nối ký ức, nơi hàng triệu mảnh ánh sáng giấy lưu giữ giấc mơ của Trái Đất.",
                 "I stepped into the memory vault where millions of paper lights held Earth's dreams.",
                 f"luminous futuristic paper corridor glowing cyan and rose near {visual_anchor}"),
                ("stormy_rooftop", 1, "sad", "zoom_in", "heartbeat", "tense",
                 "[intense] Cảnh báo! Bão từ mặt trời đang đánh thẳng vào lõi lưu trữ — hệ thống chỉ còn ba mươi giây! [pause_short]",
                 "Warning! A solar storm is striking the memory core — thirty seconds remaining!",
                 "dramatic paper solar flare illuminating a fragile layered space station"),
                ("secret_workshop", 0, "determined", "zoom_in", "dramatic_hit", "inspiring",
                 f"[intense] Hóa ra {short_topic} không phải cỗ máy lạnh lẽo — nó được tạo ra để giữ lại tình yêu thương của nhân loại! [pause_dramatic]",
                 f"Project {short_topic} was never a cold machine — it was built to preserve human love!",
                 f"radiant burst of warm golden paper light merging with cyan stars around {visual_anchor}"),
                ("starry_hill", 1, "happy", "zoom_out", "sparkle", "emotional",
                 "[whisper/soft] Công nghệ có thể đưa ta tới tận cùng vũ trụ, nhưng chính cảm xúc mới chỉ đường cho ta trở về nhà. [pause_short]",
                 "Technology carries us across galaxies, yet emotion is what guides us home.",
                 f"peaceful paper Earth rising behind {visual_anchor} in soft pastel starlight"),
                ("sunrise_city", 0, "happy", "zoom_out", "chime", "warm",
                 f"[whisper/soft] Tín hiệu {short_topic} vẫn sáng mãi giữa ngân hà như một lời hứa dịu dàng cho tương lai. [pause_dramatic]",
                 f"The signal of {short_topic} shines on across the galaxy as a gentle promise.",
                 f"hopeful futuristic paper horizon glowing at dawn with {visual_anchor}"),
            ],
        },
        "hidden_history": {
            "cast": [("minh", "Duy"), ("linh", "Mai"), ("bac_hung", "Cụ Sử")],
            "char_en": {
                "minh": "a paper-cut historian wearing a sepia satchel and warm jacket",
                "linh": "a paper-cut archivist holding an antique layered parchment scroll",
                "bac_hung": "an elder paper-cut heritage keeper holding a warm bronze oil lamp",
            },
            "beats": [
                ("secret_workshop", 0, "thinking", "zoom_in", "chime", "warm",
                 f"[whisper/soft] Ít ai biết rằng ẩn sau những trang sử cũ về {short_topic} là một bí mật bị lãng quên hàng trăm năm. [pause_dramatic]",
                 f"Few know that hidden inside old chronicles of {short_topic} lies a centuries-old secret.",
                 f"aged sepia paper archive with candlelight revealing {visual_anchor}"),
                ("sunrise_city", 1, "talking", "pan_right", "footsteps", "warm",
                 "Mai mở cuộn bản đồ cổ bằng giấy dó: những nét mực phai màu này dẫn tới một địa danh không còn trên bản đồ mới.",
                 "Mai unrolled the handmade paper map: these faded lines lead to a forgotten landmark.",
                 f"layered parchment paper town with heritage roofs and {visual_anchor}"),
                ("secret_workshop", 2, "talking", "zoom_out", "chime", "tense",
                 f"Cụ Sử khẽ chạm vào chiếc hộp gỗ cổ: người xưa ghi lại {short_topic} không phải để khoe chiến công, mà để nhắn gửi hậu thế.",
                 f"Elder Su touched the wooden box: our ancestors recorded {short_topic} as a message to the future.",
                 f"warm candlelit paper temple hall showcasing {visual_anchor}"),
                ("misty_forest", 0, "thinking", "pan_left", "footsteps", "tense",
                 "Đi qua bức tường rêu phong cũ kỹ, từng lớp thời gian như sống dậy trong ánh nến chập chờn.",
                 "Passing moss-covered walls, layers of history came alive in flickering candlelight.",
                 f"atmospheric sepia paper courtyard in soft mist featuring {visual_anchor}"),
                ("stormy_rooftop", 1, "shocked", "zoom_in", "dramatic_hit", "tense",
                 f"[intense] Nhưng khi đối chiếu hai bản ghi chép, chúng tôi sững sờ: lịch sử về {short_topic} đã từng bị hiểu nhầm hoàn toàn! [pause_dramatic]",
                 f"Comparing both chronicles, we gasped: history had misunderstood {short_topic} completely!",
                 f"dramatic crimson and bronze layered paper reveal centered on {visual_anchor}"),
                ("golden_bridge", 2, "talking", "pan_right", "sparkle", "emotional",
                 "[whisper/soft] Những con người bình dị năm ấy đã âm thầm đánh đổi tất cả để giữ vẹn nguyên ngọn lửa văn hóa hôm nay. [pause_short]",
                 "Ordinary souls quietly sacrificed everything to keep that cultural flame alive for today.",
                 f"golden candlelit paper lantern procession crossing a bridge near {visual_anchor}"),
                ("starry_hill", 0, "happy", "zoom_out", "chime", "emotional",
                 f"[whisper/soft] Hiểu đúng về {short_topic} không chỉ là nhìn về quá khứ, mà là biết trân trọng hiện tại hơn. [pause_dramatic]",
                 f"Understanding {short_topic} is not merely looking back — it teaches us to treasure today.",
                 f"serene heritage sepia diorama of {visual_anchor} under a warm glowing night sky"),
            ],
        },
    }

    w = worlds.get(world, worlds["healing_philosophy"])
    cast = w["cast"]
    char_en = w["char_en"]
    raw_beats = w["beats"]
    n_beats = len(raw_beats)

    act_chapters = [
        (0.18, "Mở đầu — Hook 10 giây"),
        (0.58, "Phát triển — Cao trào"),
        (0.78, "Bước ngoặt — Plot Twist"),
        (1.01, "Kết thúc — Lắng đọng"),
    ]
    framing_cycle = ["character_center", "character_corner_with_scenery", "broll_fullscreen", "character_center"]

    selected: List[Dict[str, Any]] = []
    for i in range(scene_count):
        progress_ratio = i / max(1, scene_count - 1)
        beat_idx = min(n_beats - 1, int(progress_ratio * n_beats))
        bg_theme, cast_i, pose, cam, sfx, emotion, vi_line, en_line, visual_en = raw_beats[beat_idx]
        cid, cname = cast[cast_i]
        chap_name = next(lbl for lim, lbl in act_chapters if progress_ratio < lim)

        framing = framing_cycle[(i + topic_seed) % len(framing_cycle)]
        if pose == "shocked" and i % 2 == 0:
            framing = "broll_fullscreen"

        mood = "calm" if progress_ratio < 0.22 else ("mystery" if progress_ratio < 0.56 else ("intense" if progress_ratio < 0.78 else "emotional"))

        shot_desc = {
            "character_center": f"centered paper-theater portrait of {char_en[cid]}, {pose} expression",
            "character_corner_with_scenery": f"wide layered diorama with {char_en[cid]} in lower corner",
            "broll_fullscreen": "full-frame scenic layered papercraft diorama without close-up faces",
        }[framing]

        # Short, concrete English visual prompt (<220 chars) with topic subject FIRST so FLUX renders the exact scene
        bg_prompt = f"{visual_en}, {shot_desc}, palette {bible['palette']}"

        selected.append({
            "scene_id": i + 1,
            "chapter": chap_name,
            "duration": avg_dur,
            "background_theme": bg_theme,
            "background_prompt": bg_prompt,
            "character_id": cid,
            "character_name": cname,
            "character_pose": pose,
            "camera_motion": cam,
            "sfx": sfx,
            "voice_emotion": emotion,
            "framing_mode": framing,
            "bgm_mood": mood,
            "dialogue_vi": vi_line,
            "dialogue_en": en_line,
        })
    return selected


def _normalize_scene(raw: Dict[str, Any], idx: int, default_dur: float) -> SceneSpec:
    valid_poses = {"happy", "sad", "shocked", "talking", "determined", "thinking"}
    valid_cams = {"zoom_in", "zoom_out", "pan_left", "pan_right", "static_drift"}
    valid_sfx = {"whoosh", "sparkle", "heartbeat", "chime", "rain", "footsteps", "dramatic_hit", "none"}
    valid_chars = {"minh": "Minh", "linh": "Linh", "bac_hung": "Bác Hùng"}
    valid_framing = {"character_center", "character_corner_with_scenery", "broll_fullscreen"}
    valid_moods = {"calm", "mystery", "intense", "emotional"}

    framing = str(raw.get("framing_mode", ["character_center", "character_corner_with_scenery", "broll_fullscreen"][idx % 3])).lower()
    if framing not in valid_framing:
        framing = "character_center"

    mood = str(raw.get("bgm_mood", "calm")).lower()
    if mood not in valid_moods:
        mood = "calm"

    cid = str(raw.get("character_id", "minh")).lower()
    if cid not in valid_chars:
        cid = ["minh", "linh", "bac_hung"][idx % 3]

    pose = str(raw.get("character_pose", "talking")).lower()
    if pose not in valid_poses:
        pose = "talking"

    cam = str(raw.get("camera_motion", "zoom_in")).lower()
    if cam not in valid_cams:
        cam = "zoom_in"

    sfx = str(raw.get("sfx", "none")).lower()
    if sfx not in valid_sfx:
        sfx = "none"

    dur = float(raw.get("duration", default_dur))
    dur = max(4.2, min(7.5, dur))

    def _clean_dialogue(text: str) -> str:
        # Remove any inline stage/audio direction bracket tags like [whisper/soft], [pause_short], [intense]
        cleaned = re.sub(r"\[[^\]]*\]", "", text)
        cleaned = re.sub(r"\s+", " ", cleaned).strip()
        cleaned = re.sub(r"\s+([,.!?;:])", r"\1", cleaned)
        return cleaned

    clean_vi = _clean_dialogue(
        str(raw.get("dialogue_vi", "Câu chuyện tiếp tục với nhiều bất ngờ thú vị phía trước."))
    )
    clean_en = _clean_dialogue(
        str(raw.get("dialogue_en", "The story continues with exciting surprises ahead."))
    )

    return SceneSpec(
        scene_id=idx + 1,
        chapter=str(raw.get("chapter", f"Chương {(idx // 10) + 1}")),
        duration=round(dur, 2),
        background_theme=str(raw.get("background_theme", "sunrise_city")),
        background_prompt=str(raw.get("background_prompt", "2D animated storytelling scene")),
        character_id=cid,
        character_name=str(raw.get("character_name", valid_chars[cid])),
        character_pose=pose,  # type: ignore[arg-type]
        dialogue_vi=clean_vi or "Câu chuyện tiếp tục với nhiều bất ngờ thú vị phía trước.",
        dialogue_en=clean_en or "The story continues with exciting surprises ahead.",
        camera_motion=cam,  # type: ignore[arg-type]
        sfx=sfx,  # type: ignore[arg-type]
        voice_emotion=str(raw.get("voice_emotion", "warm")),
        framing_mode=framing,  # type: ignore[arg-type]
        bgm_mood=mood,  # type: ignore[arg-type]
    )


def _parse_custom_script_to_scenes(req: ProductionRequest, characters: List[CharacterProfile]) -> List[Dict[str, Any]]:
    """Split user-pasted Vietnamese script into scenes with matching visual prompts."""
    raw_text = (req.custom_script or "").strip()
    chunks = [c.strip() for c in re.split(r"[\n]+|(?<=[.!?])\s+", raw_text) if len(c.strip()) >= 6]
    if not chunks:
        return []
    avg_dur = round(max(4.5, min(7.0, req.target_duration / max(1, len(chunks)))), 2)
    poses = ["talking", "thinking", "determined", "shocked", "happy", "talking"]
    cams = ["zoom_in", "pan_right", "pan_left", "zoom_out", "static_drift"]
    framings = ["character_center", "character_corner_with_scenery", "broll_fullscreen"]
    sfxs = ["chime", "none", "whoosh", "sparkle", "footsteps", "heartbeat"]
    out: List[Dict[str, Any]] = []
    n = len(chunks)
    for i, line in enumerate(chunks):
        char = characters[i % len(characters)]
        ratio = i / max(1, n - 1)
        chap = "Hồi 1: Mở đầu thu hút" if ratio < 0.25 else ("Hồi 2: Phát triển & Cao trào" if ratio < 0.75 else "Hồi 3: Giải quyết trọn vẹn & Kết thúc")
        mood = "calm" if ratio < 0.25 else ("mystery" if ratio < 0.55 else ("intense" if ratio < 0.8 else "emotional"))
        out.append({
            "scene_id": i + 1,
            "chapter": chap,
            "duration": avg_dur,
            "background_theme": "sunrise_city",
            "background_prompt": f"cinematic story illustration about {req.topic}, depicting: {line[:120]}",
            "character_id": char.character_id,
            "character_name": char.name,
            "character_pose": poses[i % len(poses)],
            "dialogue_vi": line,
            "dialogue_en": f"{req.topic[:48]} — Scene {i + 1}",
            "camera_motion": cams[i % len(cams)],
            "sfx": sfxs[i % len(sfxs)],
            "voice_emotion": "warm" if mood == "calm" else ("tense" if mood in ("mystery", "intense") else "emotional"),
            "framing_mode": framings[i % len(framings)],
            "bgm_mood": mood,
        })
    return out


async def run_showrunner(bus: JobBus, req: ProductionRequest) -> tuple[List[CharacterProfile], List[SceneSpec]]:
    # "Ít nhưng Chất": 1–3 minutes (60–180s) -> 12 to 32 high-craft scenes (~5.5s each)
    scene_count = max(12, min(32, int(round(req.target_duration / 5.5))))
    avg_dur = round(req.target_duration / scene_count, 2)
    bible = COLOR_LIGHTING_BIBLES.get(req.genre, COLOR_LIGHTING_BIBLES["healing_philosophy"])
    bus.job.color_bible = bible

    await bus.update_agent(
        "showrunner",
        status="working",
        progress=5.0,
        thought=f"Đang lập Color Bible ({bible['name']}) & kịch bản {scene_count} cảnh ({req.target_duration}s)...",
        log=f"Khởi tạo kịch bản Papercraft 3D '{req.topic}' ({req.target_duration}s / {scene_count} cảnh). Color Bible: {bible['name']}.",
        overall_progress=2.0,
    )

    # Load Character Bible from Series if selected, otherwise style template
    series = series_store.get(req.series_id) if req.series_id else None
    if series and series.get("characters"):
        characters = [
            CharacterProfile(
                character_id=c["character_id"],
                name=c["name"],
                role=c["role"],
                palette=c["palette"],
                voice=c.get("voice", VOICE_MAP["hero"]),
            )
            for c in series["characters"]
        ]
    else:
        char_templates = CHARACTER_TEMPLATES.get(req.style, CHARACTER_TEMPLATES["cozy_anime"])
        characters = [CharacterProfile(**c) for c in char_templates]
    bus.job.characters = characters

    raw_scenes: Optional[List[Dict[str, Any]]] = None
    source_label = "Offline Fallback Story Engine"

    # Priority 0: Custom User-Pasted Script!
    if req.custom_script and len(req.custom_script.strip()) >= 20:
        raw_scenes = _parse_custom_script_to_scenes(req, characters)
        scene_count = len(raw_scenes)
        source_label = "Kịch bản tay người dùng nhập (Custom Script)"
        await bus.update_agent(
            "showrunner",
            progress=40.0,
            thought=f"Đã tách kịch bản tay của bạn thành {scene_count} phân cảnh khớp từng câu!",
            overall_progress=8.0,
        )

    # Always try real LLM (Gemini -> OpenAI -> Pollinations Free LLM) so EVERY topic gets an original script!
    gemini_key = str(settings_store.get("gemini_api_key", "")).strip() or GEMINI_API_KEY
    openai_key = str(settings_store.get("openai_api_key", "")).strip() or OPENAI_API_KEY

    if not raw_scenes and gemini_key:
        await bus.update_agent(
            "showrunner",
            progress=16.0,
            thought=f"Đang gọi Gemini ({GEMINI_MODEL}) sáng tác kịch bản gốc {scene_count} cảnh...",
            log=f"Đang kết nối Gemini API ({GEMINI_MODEL})...",
            overall_progress=5.0,
        )
        raw_scenes = await _call_gemini_script(req, scene_count, bible)
        if raw_scenes and len(raw_scenes) >= max(8, scene_count // 2):
            source_label = f"Gemini API ({GEMINI_MODEL})"

    if not raw_scenes and openai_key:
        await bus.update_agent(
            "showrunner",
            progress=22.0,
            thought=f"Đang gọi OpenAI ({OPENAI_MODEL}) sáng tác kịch bản gốc {scene_count} cảnh...",
            log=f"Đang kết nối OpenAI API ({OPENAI_MODEL})...",
            overall_progress=6.0,
        )
        raw_scenes = await _call_openai_script(req, scene_count, bible)
        if raw_scenes and len(raw_scenes) >= max(8, scene_count // 2):
            source_label = f"OpenAI API ({OPENAI_MODEL})"

    if not raw_scenes:
        await bus.update_agent(
            "showrunner",
            progress=26.0,
            thought=f"Đang sáng tác kịch bản gốc riêng cho '{req.topic[:32]}...' (Free AI LLM)...",
            log="Gọi Pollinations Free LLM để sáng tác kịch bản hoàn toàn mới không trùng lặp...",
            overall_progress=7.0,
        )
        raw_scenes = await _call_pollinations_free_llm(req, scene_count, bible)
        if raw_scenes and len(raw_scenes) >= max(8, scene_count // 2):
            source_label = "Pollinations Free LLM (Original Script)"

    if not raw_scenes:
        await bus.update_agent(
            "showrunner",
            log="Không kết nối được LLM (offline) — tự động chuyển sang bộ kịch bản dự phòng.",
        )
        raw_scenes = _build_procedural_story(req, scene_count)
        source_label = "Offline Fallback Story Engine"

    # Ensure exact scene_count
    if len(raw_scenes) < scene_count:
        fallback = _build_procedural_story(req, scene_count)
        raw_scenes = raw_scenes + fallback[len(raw_scenes):scene_count]
    else:
        raw_scenes = raw_scenes[:scene_count]

    scenes: List[SceneSpec] = []
    for idx, raw in enumerate(raw_scenes):
        scene = _normalize_scene(raw, idx, avg_dur)
        scenes.append(scene)
        bus.job.scenes = scenes

        # Stream incremental progress to UI so Thought Bubble & Storyboard come alive!
        if idx % 3 == 0 or idx == scene_count - 1:
            pct = 20.0 + ((idx + 1) / scene_count) * 80.0
            await bus.update_agent(
                "showrunner",
                progress=pct,
                thought=f"Đang viết phân cảnh {idx + 1}/{scene_count} ({scene.chapter})...",
                overall_progress=2.0 + (pct / 100.0) * 14.0,
            )
            await bus.emit("scenes_batch", {"scenes": [s.model_dump() for s in scenes]})
            await asyncio.sleep(0.06)

    total_est = round(sum(s.duration for s in scenes), 1)
    await bus.update_agent(
        "showrunner",
        status="done",
        progress=100.0,
        thought=f"Hoàn tất kịch bản {len(scenes)} phân cảnh (~{total_est}s)!",
        log=f"Xuất thành công {len(scenes)} cảnh JSON ({total_est}s) bằng {source_label}.",
        output_summary={
            "source": source_label,
            "scene_count": len(scenes),
            "estimated_duration": total_est,
            "chapters": sorted(list({s.chapter for s in scenes})),
        },
        overall_progress=16.0,
    )
    await bus.emit("characters_ready", {"characters": [c.model_dump() for c in characters]})
    return characters, scenes
