import math
import random
from pathlib import Path
from typing import Dict, Tuple
import numpy as np
from PIL import Image, ImageDraw, ImageFilter


def _hex_to_rgb(h: str) -> Tuple[int, int, int]:
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def _hex_to_rgba(h: str, alpha: int = 255) -> Tuple[int, int, int, int]:
    r, g, b = _hex_to_rgb(h)
    return (r, g, b, alpha)


def _vertical_gradient(w: int, h: int, top_hex: str, mid_hex: str, bot_hex: str) -> Image.Image:
    t = np.array(_hex_to_rgb(top_hex), dtype=np.float32)
    m = np.array(_hex_to_rgb(mid_hex), dtype=np.float32)
    b = np.array(_hex_to_rgb(bot_hex), dtype=np.float32)

    y = np.linspace(0.0, 1.0, h, dtype=np.float32)[:, None]
    upper = y < 0.55
    ratio_u = np.clip(y / 0.55, 0.0, 1.0)
    ratio_l = np.clip((y - 0.55) / 0.45, 0.0, 1.0)

    grad = np.where(
        upper,
        t * (1.0 - ratio_u) + m * ratio_u,
        m * (1.0 - ratio_l) + b * ratio_l,
    )
    arr = np.repeat(grad[:, None, :], w, axis=1).astype(np.uint8)
    return Image.fromarray(arr, mode="RGB")


STYLE_TINTS = {
    "papercraft_3d": (1.06, 1.01, 0.93),
    "cozy_anime": (1.04, 1.0, 0.96),
    "flat_cartoon": (1.06, 1.05, 1.0),
    "mystery_noir": (0.78, 0.82, 0.94),
    "cyberpunk_2d": (0.95, 0.86, 1.15),
}

THEME_PALETTES = {
    "sunrise_city": ("#1E3A8A", "#F97316", "#FDE68A", "#0F172A", "#F59E0B"),
    "cozy_room": ("#312E81", "#7C3AED", "#FDBA74", "#1E1B4B", "#FEF08A"),
    "misty_forest": ("#064E3B", "#0F766E", "#99F6E4", "#022C22", "#34D399"),
    "secret_workshop": ("#1C1917", "#78350F", "#F59E0B", "#0C0A09", "#38BDF8"),
    "stormy_rooftop": ("#090D16", "#1E293B", "#475569", "#020617", "#60A5FA"),
    "starry_hill": ("#020617", "#1E1B4B", "#4338CA", "#0F172A", "#E0E7FF"),
    "golden_bridge": ("#7C2D12", "#EA580C", "#FEF08A", "#431407", "#FDE047"),
    "neon_alley": ("#09090B", "#3B0764", "#EC4899", "#09090B", "#22D3EE"),
}


def render_background(
    theme: str,
    style: str,
    width: int,
    height: int,
    seed: int,
    output_path: Path,
) -> Path:
    """Render a crisp, layered 2D animated background image."""
    rng = random.Random(seed)
    top_c, mid_c, bot_c, fg_c, accent_c = THEME_PALETTES.get(theme, THEME_PALETTES["sunrise_city"])

    if style == "mystery_noir":
        top_c, mid_c, bot_c = "#09090B", "#1E293B", "#475569"
    elif style == "cyberpunk_2d" and theme not in ("neon_alley", "stormy_rooftop"):
        top_c, mid_c, accent_c = "#0F0728", "#4C1D95", "#22D3EE"

    img = _vertical_gradient(width, height, top_c, mid_c, bot_c).convert("RGBA")
    overlay = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    # Celestial body / glow
    glow_layer = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    gdraw = ImageDraw.Draw(glow_layer)
    cx = int(width * rng.uniform(0.28, 0.72))
    cy = int(height * rng.uniform(0.18, 0.34))
    radius = int(min(width, height) * 0.14)
    gdraw.ellipse((cx - radius * 2, cy - radius * 2, cx + radius * 2, cy + radius * 2), fill=_hex_to_rgba(accent_c, 95))
    gdraw.ellipse((cx - radius, cy - radius, cx + radius, cy + radius), fill=_hex_to_rgba("#FFFBEB", 220))
    glow_layer = glow_layer.filter(ImageFilter.GaussianBlur(radius=max(12, width // 40)))
    img = Image.alpha_composite(img, glow_layer)

    # Stars for night/mystery/cyberpunk themes
    if theme in ("starry_hill", "stormy_rooftop", "neon_alley", "misty_forest") or style in ("mystery_noir", "cyberpunk_2d"):
        for _ in range(90):
            sx = rng.randint(0, width - 1)
            sy = rng.randint(0, int(height * 0.58))
            sr = rng.randint(1, 4)
            alpha = rng.randint(110, 240)
            draw.ellipse((sx - sr, sy - sr, sx + sr, sy + sr), fill=(255, 255, 255, alpha))

    # Soft stylized clouds
    if theme in ("sunrise_city", "golden_bridge", "starry_hill", "stormy_rooftop"):
        cloud_alpha = 70 if theme != "stormy_rooftop" else 45
        for _ in range(6):
            clx = rng.randint(-100, width)
            cly = rng.randint(int(height * 0.1), int(height * 0.42))
            clw = rng.randint(int(width * 0.25), int(width * 0.55))
            clh = int(clw * 0.28)
            draw.rounded_rectangle((clx, cly, clx + clw, cly + clh), radius=clh // 2, fill=(255, 255, 255, cloud_alpha))

    # Theme-specific midground architecture / scenery
    horizon = int(height * 0.62)
    fg_rgb = _hex_to_rgb(fg_c)
    acc_rgb = _hex_to_rgb(accent_c)

    if theme in ("sunrise_city", "neon_alley", "stormy_rooftop"):
        # Distant skyline layer
        x = 0
        while x < width:
            bw = rng.randint(width // 12, width // 6)
            bh = rng.randint(int(height * 0.18), int(height * 0.36))
            by = horizon - bh + int(height * 0.08)
            draw.rectangle((x, by, x + bw - 6, height), fill=(*fg_rgb, 200))
            # Lit windows
            win_cols = max(2, (bw - 24) // 26)
            win_rows = max(3, (bh - 30) // 36)
            for r_i in range(win_rows):
                for c_i in range(win_cols):
                    if rng.random() < 0.45:
                        wx = x + 12 + c_i * 24
                        wy = by + 16 + r_i * 34
                        w_col = (*acc_rgb, 210) if rng.random() < 0.7 else (255, 245, 200, 190)
                        draw.rectangle((wx, wy, wx + 12, wy + 18), fill=w_col)
            x += bw - 4

        if theme == "neon_alley":
            # Vertical neon signs
            for nx in (int(width * 0.1), int(width * 0.82)):
                ny = int(height * 0.28)
                nw = int(width * 0.1)
                nh = int(height * 0.26)
                neon_col = (236, 72, 153, 230) if nx < width // 2 else (34, 211, 238, 230)
                draw.rounded_rectangle((nx, ny, nx + nw, ny + nh), radius=14, outline=neon_col, width=6, fill=(15, 10, 30, 190))

    elif theme in ("misty_forest", "starry_hill"):
        # Layered rolling hills
        for layer_idx, (h_off, shade) in enumerate([(0.0, 165), (0.08, 210), (0.16, 245)]):
            pts = [(0, height)]
            steps = 12
            for s in range(steps + 1):
                px = int(width * s / steps)
                py = int(horizon + height * h_off + math.sin(s * 0.9 + layer_idx * 1.7 + seed) * (height * 0.045))
                pts.append((px, py))
            pts.append((width, height))
            col = (max(0, fg_rgb[0] + layer_idx * 8), max(0, fg_rgb[1] + layer_idx * 12), max(0, fg_rgb[2] + layer_idx * 10), shade)
            draw.polygon(pts, fill=col)

        # Stylized pine trees
        if theme == "misty_forest":
            for _ in range(14):
                tx = rng.randint(0, width)
                ty = rng.randint(int(height * 0.52), int(height * 0.74))
                th = rng.randint(int(height * 0.12), int(height * 0.22))
                tw = int(th * 0.42)
                draw.polygon([(tx, ty - th), (tx - tw, ty), (tx + tw, ty)], fill=(6, 42, 34, 230))
                draw.rectangle((tx - tw // 8, ty, tx + tw // 8, ty + th // 4), fill=(30, 20, 15, 235))

    elif theme in ("cozy_room", "secret_workshop"):
        # Interior wall panels + large glowing window
        draw.rectangle((0, int(height * 0.68), width, height), fill=(*fg_rgb, 240))
        # Window frame
        wx1, wy1 = int(width * 0.14), int(height * 0.14)
        wx2, wy2 = int(width * 0.86), int(height * 0.56)
        draw.rounded_rectangle((wx1, wy1, wx2, wy2), radius=24, outline=(255, 240, 210, 220), width=14)
        draw.line(((wx1 + wx2) // 2, wy1, (wx1 + wx2) // 2, wy2), fill=(255, 240, 210, 200), width=10)
        draw.line((wx1, (wy1 + wy2) // 2, wx2, (wy1 + wy2) // 2), fill=(255, 240, 210, 200), width=10)
        # Warm bookshelf / desk silhouette
        draw.rounded_rectangle((int(width * 0.05), int(height * 0.64), int(width * 0.95), int(height * 0.72)), radius=14, fill=(72, 44, 28, 245))
        # Glowing desk lamp / holographic orb
        lx, ly = int(width * 0.8), int(height * 0.62)
        draw.ellipse((lx - 45, ly - 45, lx + 45, ly + 45), fill=(*acc_rgb, 180))

    elif theme == "golden_bridge":
        # Water reflection + glowing suspension bridge silhouette
        draw.rectangle((0, horizon, width, height), fill=(40, 22, 18, 220))
        # Bridge deck
        by = int(height * 0.58)
        draw.rectangle((0, by, width, by + 26), fill=(*fg_rgb, 245))
        # Bridge towers & golden cables
        for tx in (int(width * 0.25), int(width * 0.75)):
            draw.rectangle((tx - 18, int(height * 0.26), tx + 18, by + 26), fill=(*fg_rgb, 250))
            for k in range(1, 7):
                draw.line((tx, int(height * 0.28) + k * 20, tx - k * 48, by), fill=(*acc_rgb, 190), width=4)
                draw.line((tx, int(height * 0.28) + k * 20, tx + k * 48, by), fill=(*acc_rgb, 190), width=4)

    # Rain streaks for stormy scenes
    if theme == "stormy_rooftop":
        for _ in range(90):
            rx = rng.randint(0, width)
            ry = rng.randint(0, height)
            draw.line((rx, ry, rx - 18, ry + 55), fill=(200, 225, 255, 110), width=2)

    # Floating magical light particles
    for _ in range(28):
        px = rng.randint(20, width - 20)
        py = rng.randint(int(height * 0.15), int(height * 0.85))
        pr = rng.randint(3, 9)
        draw.ellipse((px - pr, py - pr, px + pr, py + pr), fill=(*acc_rgb, rng.randint(80, 175)))

    img = Image.alpha_composite(img, overlay)

    # Bottom subtle dark scrim so bilingual subtitles always have crisp legibility
    scrim = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    sdraw = ImageDraw.Draw(scrim)
    scrim_start = int(height * 0.74)
    for y_i in range(scrim_start, height):
        alpha = int(((y_i - scrim_start) / max(1, height - scrim_start)) * 165)
        sdraw.line((0, y_i, width, y_i), fill=(6, 9, 18, alpha))
    img = Image.alpha_composite(img, scrim)

    # Apply subtle style tint
    rgb = img.convert("RGB")
    tint = STYLE_TINTS.get(style, (1.0, 1.0, 1.0))
    if tint != (1.0, 1.0, 1.0):
        arr = np.array(rgb, dtype=np.float32)
        arr[:, :, 0] = np.clip(arr[:, :, 0] * tint[0], 0, 255)
        arr[:, :, 1] = np.clip(arr[:, :, 1] * tint[1], 0, 255)
        arr[:, :, 2] = np.clip(arr[:, :, 2] * tint[2], 0, 255)
        rgb = Image.fromarray(arr.astype(np.uint8), mode="RGB")

    output_path.parent.mkdir(parents=True, exist_ok=True)
    rgb.save(output_path, format="PNG", optimize=True)
    return output_path


def render_character_sprite(
    character_id: str,
    palette: Dict[str, str],
    pose: str,
    mouth_state: int,  # 0=closed, 1=half-open, 2=wide-open
    eyes_closed: bool,
    output_path: Path,
    size: Tuple[int, int] = (720, 960),
) -> Path:
    """
    Render a consistent 2D cartoon/anime character sprite with transparent background,
    expression-specific eyes/eyebrows/props, and lip-sync mouth state.
    """
    w, h = size
    # Draw at 2x for crisp anti-aliased outlines then downsample
    sw, sh = w * 2, h * 2
    img = Image.new("RGBA", (sw, sh), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    skin = _hex_to_rgba(palette["skin"])
    hair = _hex_to_rgba(palette["hair"])
    shirt = _hex_to_rgba(palette["shirt"])
    accent = _hex_to_rgba(palette["accent"])
    eyes = _hex_to_rgba(palette["eyes"])
    outline = (22, 24, 34, 255)
    ow = 12  # crisp cartoon outline width

    cx = sw // 2
    head_cy = int(sh * 0.37)
    head_rx = int(sw * 0.25)
    head_ry = int(sh * 0.20)

    # --- Back Hair (for Linh) ---
    if character_id == "linh":
        d.ellipse((cx - head_rx - 70, head_cy - 40, cx - head_rx + 90, head_cy + 340), fill=hair, outline=outline, width=ow)
        d.ellipse((cx + head_rx - 90, head_cy - 40, cx + head_rx + 70, head_cy + 340), fill=hair, outline=outline, width=ow)

    # --- Torso / Shoulders ---
    body_top = head_cy + head_ry - 20
    d.rounded_rectangle(
        (cx - int(sw * 0.30), body_top + 40, cx + int(sw * 0.30), sh - 30),
        radius=160,
        fill=shirt,
        outline=outline,
        width=ow,
    )
    # Jacket collar / accent scarf
    d.polygon(
        [(cx - 110, body_top + 42), (cx, body_top + 220), (cx + 110, body_top + 42)],
        fill=accent,
        outline=outline,
    )
    # Inner lapel line
    d.line((cx, body_top + 220, cx, sh - 40), fill=outline, width=ow)

    # --- Neck ---
    d.rectangle((cx - 58, head_cy + head_ry - 50, cx + 58, body_top + 85), fill=skin, outline=outline, width=ow)

    # --- Ears ---
    for side in (-1, 1):
        ex = cx + side * (head_rx - 12)
        d.ellipse((ex - 42, head_cy - 28, ex + 42, head_cy + 58), fill=skin, outline=outline, width=ow)

    # --- Head ---
    d.ellipse(
        (cx - head_rx, head_cy - head_ry, cx + head_rx, head_cy + head_ry),
        fill=skin,
        outline=outline,
        width=ow,
    )

    # Subtle cheek blush
    blush_alpha = 115 if pose in ("happy", "shocked") else 55
    d.ellipse((cx - 210, head_cy + 40, cx - 115, head_cy + 95), fill=(244, 114, 182, blush_alpha))
    d.ellipse((cx + 115, head_cy + 40, cx + 210, head_cy + 95), fill=(244, 114, 182, blush_alpha))

    # --- Hair Crown & Bangs ---
    d.pieslice(
        (cx - head_rx - 22, head_cy - head_ry - 48, cx + head_rx + 22, head_cy + 40),
        start=180,
        end=360,
        fill=hair,
        outline=outline,
        width=ow,
    )
    if character_id == "minh":
        # Spiky energetic anime bangs
        bangs = [
            (cx - head_rx - 10, head_cy - 45),
            (cx - 170, head_cy - 180),
            (cx - 110, head_cy - 35),
            (cx - 40, head_cy - 195),
            (cx + 35, head_cy - 40),
            (cx + 125, head_cy - 185),
            (cx + head_rx + 10, head_cy - 45),
            (cx + head_rx + 15, head_cy - head_ry - 10),
            (cx - head_rx - 15, head_cy - head_ry - 10),
        ]
        d.polygon(bangs, fill=hair, outline=outline)
    elif character_id == "linh":
        # Soft swept bangs + star hairpin
        d.polygon(
            [
                (cx - head_rx - 10, head_cy - 40),
                (cx - 80, head_cy - 95),
                (cx + 20, head_cy - 30),
                (cx + 140, head_cy - 105),
                (cx + head_rx + 10, head_cy - 40),
                (cx + head_rx, head_cy - head_ry),
                (cx - head_rx, head_cy - head_ry),
            ],
            fill=hair,
            outline=outline,
        )
        # Hairpin accent
        d.rounded_rectangle((cx + 120, head_cy - 165, cx + 210, head_cy - 125), radius=16, fill=accent, outline=outline, width=8)
    else:
        # Bác Hùng: neat parted silver hair + glasses
        d.polygon(
            [
                (cx - head_rx - 8, head_cy - 60),
                (cx - 60, head_cy - 150),
                (cx + head_rx + 8, head_cy - 60),
                (cx + head_rx, head_cy - head_ry),
                (cx - head_rx, head_cy - head_ry),
            ],
            fill=hair,
            outline=outline,
        )

    # --- Eyes ---
    eye_y = head_cy + 10
    eye_dx = 128
    if eyes_closed:
        for side in (-1, 1):
            ex = cx + side * eye_dx
            d.arc((ex - 54, eye_y - 26, ex + 54, eye_y + 34), start=15, end=165, fill=outline, width=14)
    elif pose == "happy":
        for side in (-1, 1):
            ex = cx + side * eye_dx
            d.arc((ex - 54, eye_y - 36, ex + 54, eye_y + 38), start=195, end=345, fill=outline, width=14)
    else:
        er = 54 if pose == "shocked" else 44
        for side in (-1, 1):
            ex = cx + side * eye_dx
            # Sclera
            d.ellipse((ex - er, eye_y - er, ex + er, eye_y + er), fill=(255, 255, 255, 255), outline=outline, width=10)
            # Iris/pupil
            pr = 20 if pose == "shocked" else 28
            d.ellipse((ex - pr, eye_y - pr, ex + pr, eye_y + pr), fill=eyes)
            # Sparkle highlight
            d.ellipse((ex - pr + 8, eye_y - pr + 6, ex - pr + 26, eye_y - pr + 24), fill=(255, 255, 255, 255))

    # Glasses for Bác Hùng
    if character_id == "bac_hung":
        for side in (-1, 1):
            ex = cx + side * eye_dx
            d.rounded_rectangle((ex - 76, eye_y - 54, ex + 76, eye_y + 54), radius=24, outline=accent, width=10)
        d.line((cx - eye_dx + 76, eye_y, cx + eye_dx - 76, eye_y), fill=accent, width=10)

    # --- Eyebrows (pose driven) ---
    brow_y = eye_y - 78
    for side in (-1, 1):
        ex = cx + side * eye_dx
        if pose == "determined":
            d.line((ex - 54, brow_y - side * 18, ex + 54, brow_y + side * 22), fill=outline, width=14)
        elif pose == "sad":
            d.line((ex - 54, brow_y + side * 20, ex + 54, brow_y - side * 16), fill=outline, width=14)
        elif pose == "shocked":
            d.arc((ex - 52, brow_y - 38, ex + 52, brow_y + 18), start=195, end=345, fill=outline, width=13)
        elif pose == "thinking":
            y_off = -16 if side == 1 else 6
            d.line((ex - 50, brow_y + y_off, ex + 50, brow_y + y_off - 8 * side), fill=outline, width=13)
        else:
            d.arc((ex - 50, brow_y - 20, ex + 50, brow_y + 24), start=200, end=340, fill=outline, width=12)

    # --- Nose ---
    d.arc((cx - 14, head_cy + 44, cx + 14, head_cy + 78), start=20, end=150, fill=outline, width=8)

    # --- Mustache for Bác Hùng ---
    if character_id == "bac_hung":
        d.rounded_rectangle((cx - 88, head_cy + 94, cx + 88, head_cy + 132), radius=18, fill=hair, outline=outline, width=8)

    # --- Mouth (Lip-Sync driven!) ---
    my = head_cy + 152
    if mouth_state == 0:
        if pose == "sad":
            d.arc((cx - 56, my - 10, cx + 56, my + 48), start=200, end=340, fill=outline, width=12)
        elif pose == "happy":
            d.arc((cx - 72, my - 46, cx + 72, my + 34), start=15, end=165, fill=outline, width=13)
        elif pose == "shocked":
            d.ellipse((cx - 28, my - 22, cx + 28, my + 34), fill=(153, 27, 27, 255), outline=outline, width=10)
        else:
            d.line((cx - 50, my + 4, cx + 50, my + 4), fill=outline, width=12)
    elif mouth_state == 1:
        # Half-open talking mouth
        d.rounded_rectangle((cx - 64, my - 24, cx + 64, my + 36), radius=28, fill=(185, 28, 28, 255), outline=outline, width=10)
        d.rectangle((cx - 46, my - 18, cx + 46, my - 2), fill=(255, 255, 255, 255))
    else:
        # Wide-open expressive talking mouth
        d.ellipse((cx - 74, my - 36, cx + 74, my + 58), fill=(153, 27, 27, 255), outline=outline, width=10)
        d.pieslice((cx - 52, my + 4, cx + 52, my + 54), start=180, end=360, fill=(248, 113, 113, 255))
        d.rectangle((cx - 48, my - 28, cx + 48, my - 6), fill=(255, 255, 255, 255))

    # --- Expression Emotion Badges (Anime/Cartoon visual flair) ---
    if pose == "shocked":
        # Exclamation marks
        d.rounded_rectangle((cx + head_rx + 36, head_cy - 180, cx + head_rx + 70, head_cy - 60), radius=16, fill=(250, 204, 21, 255), outline=outline, width=8)
        d.ellipse((cx + head_rx + 36, head_cy - 42, cx + head_rx + 70, head_cy - 8), fill=(250, 204, 21, 255), outline=outline, width=8)
    elif pose == "happy":
        # Sparkle star
        sx, sy = cx + head_rx + 45, head_cy - 140
        d.polygon(
            [(sx, sy - 42), (sx + 14, sy - 14), (sx + 42, sy), (sx + 14, sy + 14),
             (sx, sy + 42), (sx - 14, sy + 14), (sx - 42, sy), (sx - 14, sy - 14)],
            fill=(253, 224, 71, 255),
            outline=outline,
        )
    elif pose == "thinking":
        # Thought dots
        d.ellipse((cx + head_rx + 20, head_cy - 60, cx + head_rx + 46, head_cy - 34), fill=(255, 255, 255, 235), outline=outline, width=7)
        d.ellipse((cx + head_rx + 46, head_cy - 110, cx + head_rx + 86, head_cy - 70), fill=(255, 255, 255, 235), outline=outline, width=7)

    # Smooth downsample for anti-aliased cartoon finish
    final = img.resize((w, h), Image.Resampling.LANCZOS)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    final.save(output_path, format="PNG", optimize=True)
    return output_path


def _add_paper_grain(img: Image.Image, strength: float = 9.0, seed: int = 42) -> Image.Image:
    """Add subtle tactile cotton/craft paper fiber texture while preserving alpha."""
    rng = np.random.default_rng(seed)
    arr = np.array(img, dtype=np.float32)
    noise = rng.normal(0.0, strength, size=(arr.shape[0], arr.shape[1], 1)).astype(np.float32)
    if arr.shape[2] == 4:
        arr[:, :, :3] = np.clip(arr[:, :, :3] + noise, 0, 255)
    else:
        arr = np.clip(arr + noise, 0, 255)
    return Image.fromarray(arr.astype(np.uint8), mode=img.mode)


def _add_layer_drop_shadow(
    layer: Image.Image,
    offset: Tuple[int, int] = (14, 18),
    blur_radius: int = 16,
    shadow_rgba: Tuple[int, int, int, int] = (32, 18, 10, 135),
) -> Image.Image:
    """Cast a realistic soft 3D paper cutout shadow behind an RGBA paper layer."""
    w, h = layer.size
    alpha = layer.split()[3]
    shadow = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    solid = Image.new("RGBA", (w, h), shadow_rgba)
    shadow.paste(solid, offset, mask=alpha)
    shadow = shadow.filter(ImageFilter.GaussianBlur(radius=blur_radius))
    return Image.alpha_composite(shadow, layer)


def apply_papercraft_diecut_effect(
    sprite_path: Path,
    border_px: int = 15,
) -> Path:
    """
    Upgrade a 2D character sprite into a tactile Papercraft Die-Cut Sticker:
    - Crisp warm-white die-cut paper sticker border (#FAF6EE) around silhouette
    - Soft 3D offset drop shadow underneath so the character sits naturally in a 3D paper diorama
    """
    src = Image.open(sprite_path).convert("RGBA")
    pad = border_px + 28
    cw, ch = src.width + pad * 2, src.height + pad * 2
    padded = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    padded.paste(src, (pad, pad), src)

    alpha = padded.split()[3]
    # Dilate alpha to form crisp white die-cut paper border
    k = border_px * 2 + 1
    if k % 2 == 0:
        k += 1
    dilated = alpha.filter(ImageFilter.MaxFilter(size=min(31, k)))
    border_layer = Image.new("RGBA", (cw, ch), (250, 246, 236, 255))
    sticker = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    sticker.paste(border_layer, (0, 0), mask=dilated)
    sticker = Image.alpha_composite(sticker, padded)
    sticker = _add_paper_grain(sticker, strength=5.0, seed=77)

    # Soft 3D paper drop shadow behind the die-cut sticker
    with_shadow = _add_layer_drop_shadow(
        sticker,
        offset=(12, 18),
        blur_radius=14,
        shadow_rgba=(30, 16, 8, 145),
    )
    # Resize back to original sprite dimensions cleanly
    final = with_shadow.resize(src.size, Image.Resampling.LANCZOS)
    final.save(sprite_path, format="PNG", optimize=True)
    return sprite_path


def render_papercraft_diorama_layers(
    theme: str,
    width: int,
    height: int,
    seed: int,
    far_path: Path,
    mid_path: Path,
    fore_path: Path,
    composite_path: Path,
) -> Tuple[Path, Path, Path, Path]:
    """
    Render a rich 3-Layer Papercraft 3D Diorama (Far, Midground, Foreground) with:
    - Warm studio palette & matte paper grain
    - Distinct layered paper cutouts casting realistic soft 3D shadows
    - Transparent mid/fore layers ready for multi-speed FFmpeg Parallax!
    """
    rng = random.Random(seed)
    warm_palettes = {
        "sunrise_city": ("#FDE68A", "#FDBA74", "#FB923C", "#9A3412", "#7C2D12", "#FEF3C7"),
        "cozy_room": ("#FEF3C7", "#FDE68A", "#F59E0B", "#B45309", "#78350F", "#FFFBEB"),
        "misty_forest": ("#D1FAE5", "#6EE7B7", "#10B981", "#047857", "#064E3B", "#FEF3C7"),
        "secret_workshop": ("#FDE68A", "#D97706", "#92400E", "#78350F", "#451A03", "#FEF9C3"),
        "stormy_rooftop": ("#CBD5E1", "#64748B", "#475569", "#334155", "#1E293B", "#FDE68A"),
        "starry_hill": ("#312E81", "#4338CA", "#6366F1", "#1E1B4B", "#0F172A", "#FEF08A"),
        "golden_bridge": ("#FEF3C7", "#FDBA74", "#EA580C", "#9A3412", "#7C2D12", "#FFFBEB"),
        "neon_alley": ("#4C1D95", "#7C3AED", "#EC4899", "#3B0764", "#1E1B4B", "#FDE047"),
    }
    sky_t, sky_m, hill_far, mid_col, fore_col, sun_col = warm_palettes.get(
        theme, warm_palettes["sunrise_city"]
    )

    # --- LAYER 1: FAR BACKGROUND PAPER SKY + CUTOUT SUN + DISTANT PAPER HILLS ---
    far_img = _vertical_gradient(width, height, sky_t, sky_m, hill_far).convert("RGBA")

    # Cutout paper sun/moon + fluffy paper clouds
    sky_cut = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sky_cut)
    sx, sy = int(width * rng.uniform(0.3, 0.7)), int(height * rng.uniform(0.16, 0.28))
    sr = int(min(width, height) * 0.11)
    sd.ellipse((sx - sr, sy - sr, sx + sr, sy + sr), fill=_hex_to_rgba(sun_col, 255))
    # Layered paper clouds
    for _ in range(5):
        cx = rng.randint(-60, width - 120)
        cy = rng.randint(int(height * 0.10), int(height * 0.36))
        cw = rng.randint(int(width * 0.22), int(width * 0.44))
        ch = int(cw * 0.32)
        sd.rounded_rectangle((cx, cy, cx + cw, cy + ch), radius=ch // 2, fill=(255, 251, 242, 245))
    sky_cut = _add_layer_drop_shadow(sky_cut, offset=(8, 12), blur_radius=12, shadow_rgba=(40, 22, 10, 85))
    far_img = Image.alpha_composite(far_img, sky_cut)

    # Distant paper hill layer
    far_hill = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    hd = ImageDraw.Draw(far_hill)
    pts = [(0, height)]
    for i in range(13):
        px = int(width * i / 12)
        py = int(height * 0.56 + math.sin(i * 0.8 + seed) * (height * 0.05))
        pts.append((px, py))
    pts.append((width, height))
    hd.polygon(pts, fill=_hex_to_rgba(hill_far, 255))
    far_hill = _add_layer_drop_shadow(far_hill, offset=(0, -10), blur_radius=14, shadow_rgba=(35, 20, 10, 95))
    far_img = Image.alpha_composite(far_img, far_hill)
    far_img = _add_paper_grain(far_img, strength=7.5, seed=seed)

    # --- LAYER 2: MIDGROUND PAPER CUTOUTS (BUILDINGS / TREES / ARCHES) ---
    mid_raw = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    md = ImageDraw.Draw(mid_raw)
    mid_rgb = _hex_to_rgb(mid_col)
    if theme in ("sunrise_city", "neon_alley", "stormy_rooftop", "golden_bridge"):
        x = 0
        while x < width:
            bw = rng.randint(width // 10, width // 5)
            bh = rng.randint(int(height * 0.18), int(height * 0.34))
            by = int(height * 0.72) - bh
            md.rounded_rectangle((x, by, x + bw - 10, height), radius=14, fill=(*mid_rgb, 255))
            # Paper cutout lit windows
            for wy in range(by + 28, int(height * 0.68), 48):
                for wx in range(x + 18, x + bw - 32, 34):
                    if rng.random() < 0.55:
                        md.rectangle((wx, wy, wx + 18, wy + 24), fill=_hex_to_rgba(sun_col, 235))
            x += bw - 6
    else:
        # Paper rolling meadow + layered cutout paper pine/round trees
        m_pts = [(0, height)]
        for i in range(13):
            px = int(width * i / 12)
            py = int(height * 0.66 + math.cos(i * 0.9 + seed) * (height * 0.04))
            m_pts.append((px, py))
        m_pts.append((width, height))
        md.polygon(m_pts, fill=(*mid_rgb, 255))
        for _ in range(9):
            tx = rng.randint(40, width - 40)
            ty = rng.randint(int(height * 0.56), int(height * 0.72))
            th = rng.randint(int(height * 0.11), int(height * 0.20))
            tw = int(th * 0.45)
            md.polygon([(tx, ty - th), (tx - tw, ty), (tx + tw, ty)], fill=(*mid_rgb, 255))

    mid_img = _add_layer_drop_shadow(mid_raw, offset=(12, 16), blur_radius=16, shadow_rgba=(28, 16, 8, 130))
    mid_img = _add_paper_grain(mid_img, strength=6.5, seed=seed + 11)

    # --- LAYER 3: FOREGROUND PAPER FRAME / FOLIAGE (DEPTH OF FIELD) ---
    fore_raw = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    fd = ImageDraw.Draw(fore_raw)
    fore_rgb = _hex_to_rgb(fore_col)
    # Left & right cutout paper foliage framing the diorama stage!
    fd.ellipse((-int(width * 0.16), int(height * 0.68), int(width * 0.28), int(height * 1.06)), fill=(*fore_rgb, 255))
    fd.ellipse((int(width * 0.72), int(height * 0.68), int(width * 1.16), int(height * 1.06)), fill=(*fore_rgb, 255))
    # Top subtle paper theater arch corners
    fd.pieslice((-int(width * 0.18), -int(height * 0.12), int(width * 0.24), int(height * 0.14)), 0, 90, fill=(*fore_rgb, 235))
    fd.pieslice((int(width * 0.76), -int(height * 0.12), int(width * 1.18), int(height * 0.14)), 90, 180, fill=(*fore_rgb, 235))

    fore_img = _add_layer_drop_shadow(fore_raw, offset=(0, -12), blur_radius=18, shadow_rgba=(20, 10, 5, 145))
    fore_img = _add_paper_grain(fore_img, strength=6.0, seed=seed + 23)

    # Save all 3 layers + full composited preview
    for p in (far_path, mid_path, fore_path, composite_path):
        p.parent.mkdir(parents=True, exist_ok=True)
    far_img.convert("RGB").save(far_path, format="PNG", optimize=True)
    mid_img.save(mid_path, format="PNG", optimize=True)
    fore_img.save(fore_path, format="PNG", optimize=True)

    comp = Image.alpha_composite(far_img, mid_img)
    comp = Image.alpha_composite(comp, fore_img).convert("RGB")
    comp.save(composite_path, format="PNG", optimize=True)
    return far_path, mid_path, fore_path, composite_path


def render_paper_label_tag(
    out_w: int,
    out_h: int,
    output_path: Path,
) -> Path:
    """
    Create a tactile raised Papercraft Label Tag PNG (nhãn giấy dán nổi)
    with warm cream paper grain, craft-brown stitched border, and soft 3D shadow
    positioned behind the bilingual subtitle zone.
    """
    img = Image.new("RGBA", (out_w, out_h), (0, 0, 0, 0))
    tag_layer = Image.new("RGBA", (out_w, out_h), (0, 0, 0, 0))
    d = ImageDraw.Draw(tag_layer)

    margin_x = int(out_w * 0.055)
    box_h = int(out_h * 0.175) if out_h >= 1600 else int(out_h * 0.22)
    box_y2 = out_h - (int(out_h * 0.04) if out_h >= 1600 else int(out_h * 0.03))
    box_y1 = box_y2 - box_h

    # Warm cream paper label body
    d.rounded_rectangle(
        (margin_x, box_y1, out_w - margin_x, box_y2),
        radius=28,
        fill=(250, 245, 232, 242),
        outline=(140, 98, 57, 255),
        width=6,
    )
    # Inner craft-paper stitch trim
    d.rounded_rectangle(
        (margin_x + 14, box_y1 + 14, out_w - margin_x - 14, box_y2 - 14),
        radius=20,
        outline=(194, 154, 108, 220),
        width=3,
    )
    # Left & right decorative paper brass pins
    pin_y = (box_y1 + box_y2) // 2
    for px in (margin_x + 34, out_w - margin_x - 34):
        d.ellipse((px - 10, pin_y - 10, px + 10, pin_y + 10), fill=(217, 119, 6, 255), outline=(120, 53, 15, 255), width=3)

    tag_layer = _add_paper_grain(tag_layer, strength=5.5, seed=99)
    final = _add_layer_drop_shadow(
        tag_layer,
        offset=(8, 14),
        blur_radius=14,
        shadow_rgba=(28, 16, 8, 140),
    )
    output_path.parent.mkdir(parents=True, exist_ok=True)
    final.save(output_path, format="PNG", optimize=True)
    return output_path
