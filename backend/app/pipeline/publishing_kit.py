import textwrap
from pathlib import Path
from typing import Any, Dict, List
from PIL import Image, ImageDraw, ImageFont

from ..models import ProductionRequest, SceneSpec


def _load_bold_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = [
        "C:/Windows/Fonts/arialbd.ttf",
        "C:/Windows/Fonts/segoeuib.ttf",
        "C:/Windows/Fonts/tahomabd.ttf",
        "C:/Windows/Fonts/arial.ttf",
    ]
    for path in candidates:
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size)
            except Exception:
                continue
    return ImageFont.load_default()


def generate_publishing_kit(
    job_id: str,
    req: ProductionRequest,
    scenes: List[SceneSpec],
    job_dir: Path,
    final_duration: float,
) -> Dict[str, Any]:
    """
    Auto-generate Publishing Kit on video completion:
    - 3 high-CTR Vietnamese titles
    - SEO-optimized description with chapter timestamps
    - Curated viral hashtags
    - Artistic 1080x1920 Thumbnail PNG with bold stylized title overlay
    """
    topic = req.topic.strip()
    short_topic = topic if len(topic) <= 58 else topic[:55] + "..."
    mins = max(3, int(round(final_duration / 60.0)))

    titles = [
        f"🔥 {short_topic} | Phim Hoạt Hình 2D Kể Chuyện ({mins} Phút Full HD)",
        f"Sự thật bất ngờ đằng sau {short_topic} — Bạn sẽ không tin đoạn kết!",
        f"[Hoạt Hình Song Ngữ Việt–Anh] {short_topic} • Tập Đặc Biệt",
    ]

    # Build chapter timestamps
    chapter_lines: List[str] = []
    seen_chaps: set[str] = set()
    cursor = 0.0
    for s in scenes:
        if s.chapter not in seen_chaps:
            seen_chaps.add(s.chapter)
            mm = int(cursor // 60)
            ss = int(cursor % 60)
            chapter_lines.append(f"{mm:02d}:{ss:02d} — {s.chapter}")
        cursor += s.actual_duration or s.duration

    seo_description = (
        f"🎬 {topic}\n\n"
        f"Câu chuyện hoạt hình 2D khung dọc ({req.style.replace('_', ' ').title()}) dài {mins} phút "
        f"được sản xuất tự động bởi 5 AI Agent trong AI Anime Studio, tích hợp nhép miệng theo giọng đọc, "
        f"đa góc quay điện ảnh, nhạc nền chuyển cảm xúc và phụ đề song ngữ Việt–Anh.\n\n"
        f"⏱️ Mốc thời gian các chương:\n"
        + "\n".join(chapter_lines[:10])
        + "\n\n👉 Nhấn Đăng ký & bật chuông để đón xem các tập hoạt hình AI tiếp theo!"
    )

    hashtags = [
        "#AIAnimeStudio",
        "#HoatHinh2D",
        "#KeChuyenHoạtHinh",
        "#PhuDeSongNgu",
        "#ShortsVietNam",
        f"#{req.style.replace('_', '')}",
    ]

    # Render artistic Thumbnail PNG (1080x1920 or 1280x720)
    thumb_path = job_dir / "thumbnail.png"
    bg_candidates = sorted((job_dir / "assets" / "backgrounds").glob("scene_*.png"))
    hero_candidates = sorted((job_dir / "assets" / "characters").glob("minh/*/m0.png"))

    tw, th = (1080, 1920) if req.aspect_ratio == "9:16" else (1280, 720)
    if bg_candidates:
        bg_img = Image.open(bg_candidates[min(2, len(bg_candidates) - 1)]).convert("RGBA")
        bg_img = bg_img.resize((tw, th), Image.Resampling.LANCZOS)
    else:
        bg_img = Image.new("RGBA", (tw, th), (15, 23, 42, 255))

    # Only composite geometric Pillow hero character if the video did NOT use full-frame AI artwork
    used_ai_art = any(getattr(s, "use_ai_fullframe", False) for s in scenes)
    if hero_candidates and not used_ai_art:
        ch_img = Image.open(hero_candidates[0]).convert("RGBA")
        ch_h = int(th * 0.56)
        ch_w = int(ch_img.width * (ch_h / ch_img.height))
        ch_img = ch_img.resize((ch_w, ch_h), Image.Resampling.LANCZOS)
        bg_img.alpha_composite(ch_img, ((tw - ch_w) // 2, th - ch_h - int(th * 0.08)))

    # Add top/bottom dramatic gradient scrim for viral thumbnail typography
    overlay = Image.new("RGBA", (tw, th), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    for y in range(int(th * 0.44)):
        alpha = int((1.0 - y / (th * 0.44)) * 210)
        draw.line((0, y, tw, y), fill=(8, 12, 24, alpha))
    for y in range(int(th * 0.72), th):
        alpha = int(((y - th * 0.72) / (th * 0.28)) * 225)
        draw.line((0, y, tw, y), fill=(8, 12, 24, alpha))

    # Top glowing badge
    badge_font = _load_bold_font(38 if tw <= 1080 else 32)
    badge_text = f"AI ANIME STUDIO  •  {mins} PHÚT FULL HD"
    draw.rounded_rectangle((64, 72, tw - 64, 152), radius=24, fill=(245, 158, 11, 240))
    draw.text((tw // 2, 112), badge_text, font=badge_font, fill=(15, 23, 42, 255), anchor="mm")

    # Bold stylized title text with heavy dark outline
    title_font = _load_bold_font(76 if tw <= 1080 else 64)
    wrapped = textwrap.wrap(topic.upper(), width=18 if tw <= 1080 else 28)[:3]
    y_cursor = 220 if tw <= 1080 else 190
    for idx, line in enumerate(wrapped):
        fill_col = (253, 224, 71, 255) if idx % 2 == 0 else (255, 255, 255, 255)
        # Heavy outline
        for ox in (-5, -3, 0, 3, 5):
            for oy in (-5, -3, 0, 3, 5):
                if ox != 0 or oy != 0:
                    draw.text((tw // 2 + ox, y_cursor + oy), line, font=title_font, fill=(10, 12, 22, 255), anchor="mm")
        draw.text((tw // 2, y_cursor), line, font=title_font, fill=fill_col, anchor="mm")
        y_cursor += 96 if tw <= 1080 else 78

    # Bottom subtitle ribbon
    sub_font = _load_bold_font(40 if tw <= 1080 else 32)
    draw.rounded_rectangle((120, th - 155, tw - 120, th - 75), radius=20, fill=(16, 185, 129, 235))
    draw.text((tw // 2, th - 115), "PHỤ ĐỀ SONG NGỮ VIỆT – ANH", font=sub_font, fill=(15, 23, 42, 255), anchor="mm")

    final_thumb = Image.alpha_composite(bg_img, overlay).convert("RGB")
    final_thumb.save(thumb_path, format="PNG", optimize=True)

    return {
        "titles": titles,
        "seo_description": seo_description,
        "hashtags": hashtags,
        "thumbnail_url": f"/media/{job_id}/thumbnail.png",
    }
