import asyncio
import io
import urllib.parse
from pathlib import Path
from typing import Tuple
import httpx
from PIL import Image, ImageDraw, ImageEnhance

from ..settings_store import settings_store


# Style prefix goes FIRST so it is NEVER truncated in URL queries!
STYLE_PROMPT_DIRECTIVES = {
    "papercraft_3d": (
        "colorful 3D layered papercraft diorama, handcrafted textured cardstock cutout art, "
        "crisp sharp focus, clean paper edges with subtle drop shadows, warm Pixar storybook studio lighting, vibrant colors"
    ),
    "fairy_tale_3d": (
        "Disney Pixar 3D animated fairy tale movie still, enchanting storybook illustration, "
        "magical golden hour volumetric lighting, sparkling fairy dust, lush cinematic environment, "
        "expressive stylized character, ultra detailed 8k render, masterpiece, no text, no watermark"
    ),
    "cozy_anime": (
        "Studio Ghibli Makoto Shinkai anime film still, breathtaking hand-painted 2D anime illustration, "
        "warm sunlight streaming through clouds, rich nostalgic colors, expressive anime character, "
        "cinematic composition, masterpiece, no text, no watermark"
    ),
    "flat_cartoon": (
        "modern high-budget 2D animated feature film illustration, vibrant stylized cartoon art, "
        "clean expressive character design, rich painterly background, warm studio lighting, "
        "masterpiece, no text, no watermark"
    ),
    "mystery_noir": (
        "cinematic animated mystery film still, atmospheric moody twilight lighting, golden streetlamps, "
        "dramatic shadows and fog, richly detailed illustrated character, masterpiece, no text, no watermark"
    ),
    "cyberpunk_2d": (
        "Spider-Verse Arcane style animated sci-fi illustration, glowing neon reflections, "
        "cinematic rain-slicked futuristic city, expressive stylized character, masterpiece, no text, no watermark"
    ),
}


def _polish_cinema_image(img: Image.Image, target_w: int, target_h: int) -> Image.Image:
    """Upscale cleanly to overscan Full HD and apply subtle bottom gradient scrim for legible subtitles."""
    img = img.convert("RGB")
    # Center-crop to exact target aspect ratio before resizing so there is zero stretching
    src_ratio = img.width / max(1, img.height)
    dst_ratio = target_w / max(1, target_h)
    if src_ratio > dst_ratio:
        new_w = int(img.height * dst_ratio)
        left = (img.width - new_w) // 2
        img = img.crop((left, 0, left + new_w, img.height))
    else:
        new_h = int(img.width / dst_ratio)
        top = (img.height - new_h) // 2
        img = img.crop((0, top, img.width, top + new_h))

    img = img.resize((target_w, target_h), Image.Resampling.LANCZOS)
    img = ImageEnhance.Color(img).enhance(1.06)
    img = ImageEnhance.Contrast(img).enhance(1.04)

    # Subtle bottom dark gradient scrim so subtitles remain crystal-clear without hiding artwork
    rgba = img.convert("RGBA")
    scrim = Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(scrim)
    scrim_y = int(target_h * 0.72)
    span = max(1, target_h - scrim_y)
    for y in range(scrim_y, target_h):
        alpha = int(((y - scrim_y) / span) ** 1.4 * 165)
        draw.line((0, y, target_w, y), fill=(8, 10, 18, alpha))
    return Image.alpha_composite(rgba, scrim).convert("RGB")


async def generate_ai_scene_illustration(
    scene_prompt: str,
    style: str,
    target_w: int,
    target_h: int,
    seed: int,
    output_path: Path,
) -> Tuple[bool, str]:
    """
    Generate a cinema-quality full-frame AI illustration for a scene.
    Priority:
      1. Hugging Face FLUX.1-schnell (if HF_TOKEN is configured)
      2. Pollinations.ai Free AI Image Generator (zero API key required, works out-of-the-box!)
    Returns (success, provider_name).
    """
    style_prefix = STYLE_PROMPT_DIRECTIVES.get(style, STYLE_PROMPT_DIRECTIVES["papercraft_3d"])
    # Put the EXACT concrete scene subject FIRST so the AI image ALWAYS matches the script!
    clean_scene = " ".join(scene_prompt.split())[:260]
    full_prompt = f"{clean_scene}, in the style of {style_prefix}, vertical 9:16, masterpiece, no text, no watermark"
    output_path.parent.mkdir(parents=True, exist_ok=True)

    if target_h > target_w:
        gen_w, gen_h = 768, 1344
    elif target_w > target_h:
        gen_w, gen_h = 1344, 768
    else:
        gen_w, gen_h = 1024, 1024

    # --- Provider 0: Gemini Native Image (Nano Banana) if key has image quota ---
    gemini_key = str(settings_store.get("gemini_api_key", "")).strip()
    if gemini_key:
        try:
            async with httpx.AsyncClient(timeout=45.0) as client:
                resp = await client.post(
                    f"https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite-image:generateContent?key={gemini_key}",
                    json={
                        "contents": [{"parts": [{"text": full_prompt}]}],
                        "generationConfig": {"responseModalities": ["IMAGE"]},
                    },
                )
                if resp.status_code == 200:
                    import base64
                    for part in resp.json().get("candidates", [{}])[0].get("content", {}).get("parts", []):
                        b64 = part.get("inlineData", {}).get("data")
                        if b64:
                            img = Image.open(io.BytesIO(base64.b64decode(b64)))
                            polished = _polish_cinema_image(img, target_w, target_h)
                            polished.save(output_path, format="PNG", optimize=True)
                            return True, "gemini_nano_banana"
        except Exception:
            pass

    # --- Provider 1: Hugging Face FLUX (if HF_TOKEN set) ---
    hf_token = str(settings_store.get("hf_token", "")).strip()
    if hf_token:
        try:
            async with httpx.AsyncClient(timeout=45.0) as client:
                resp = await client.post(
                    "https://router.huggingface.co/hf-inference/models/black-forest-labs/FLUX.1-schnell",
                    headers={"Authorization": f"Bearer {hf_token}"},
                    json={"inputs": full_prompt},
                )
                if resp.status_code == 200 and resp.headers.get("content-type", "").startswith("image"):
                    img = Image.open(io.BytesIO(resp.content))
                    polished = _polish_cinema_image(img, target_w, target_h)
                    polished.save(output_path, format="PNG", optimize=True)
                    return True, "huggingface_flux"
        except Exception:
            pass

    # --- Provider 2: Pollinations.ai Free Fallback (tries flux -> turbo -> default) ---
    encoded = urllib.parse.quote(full_prompt, safe="")
    candidate_urls = [
        f"https://image.pollinations.ai/prompt/{encoded}?model=flux&width={gen_w}&height={gen_h}&nologo=true&seed={seed}",
        f"https://image.pollinations.ai/prompt/{encoded}?width={gen_w}&height={gen_h}&nologo=true&seed={seed}",
        f"https://image.pollinations.ai/prompt/{encoded}?model=turbo&width={gen_w}&height={gen_h}&nologo=true&seed={seed}",
    ]
    for attempt, url in enumerate(candidate_urls):
        try:
            async with httpx.AsyncClient(timeout=45.0, follow_redirects=True) as client:
                resp = await client.get(url)
                if (
                    resp.status_code == 200
                    and resp.headers.get("content-type", "").startswith("image")
                    and len(resp.content) > 12000
                ):
                    img = Image.open(io.BytesIO(resp.content))
                    polished = _polish_cinema_image(img, target_w, target_h)
                    polished.save(output_path, format="PNG", optimize=True)
                    return True, "pollinations_flux"
        except Exception:
            pass
        if attempt < len(candidate_urls) - 1:
            await asyncio.sleep(1.2 * (attempt + 1))

    return False, "offline_fallback"
