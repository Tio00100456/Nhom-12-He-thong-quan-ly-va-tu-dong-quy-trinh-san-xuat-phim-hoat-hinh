import asyncio
import math
import subprocess
import wave
from pathlib import Path
from typing import Dict, List, Optional, Tuple
import httpx
import numpy as np

from ..config import get_ffmpeg_path
from ..settings_store import settings_store


CHARACTER_VOICE_SETTINGS = {
    "minh": ("vi-VN-NamMinhNeural", "+2%", "+4Hz"),
    "linh": ("vi-VN-HoaiMyNeural", "+4%", "+6Hz"),
    "bac_hung": ("vi-VN-NamMinhNeural", "-7%", "-14Hz"),
    "narrator": ("vi-VN-NamMinhNeural", "-2%", "-4Hz"),
}

EMOTION_PROSODY = {
    "warm": ("+0%", "+2Hz"),
    "excited": ("+10%", "+8Hz"),
    "tense": ("+6%", "-4Hz"),
    "emotional": ("-8%", "-4Hz"),
    "inspiring": ("+3%", "+5Hz"),
    "neutral": ("+0%", "+0Hz"),
}


async def _try_elevenlabs_tts(text: str, output_mp3: Path, api_key: str) -> bool:
    if not api_key:
        return False
    # ElevenLabs Multilingual v2 supports natural Vietnamese!
    voice_id = "21m00Tcm4TlvDq8ikWAM"
    try:
        async with httpx.AsyncClient(timeout=25.0) as client:
            resp = await client.post(
                f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}",
                headers={"xi-api-key": api_key, "Content-Type": "application/json"},
                json={
                    "text": text,
                    "model_id": "eleven_multilingual_v2",
                    "voice_settings": {"stability": 0.45, "similarity_boost": 0.78},
                },
            )
            if resp.status_code == 200 and len(resp.content) > 1000:
                output_mp3.write_bytes(resp.content)
                return True
    except Exception:
        pass
    return False


async def _try_openai_tts(text: str, character_id: str, output_mp3: Path, api_key: str) -> bool:
    if not api_key:
        return False
    voice = {"minh": "onyx", "linh": "nova", "bac_hung": "echo"}.get(character_id, "alloy")
    try:
        async with httpx.AsyncClient(timeout=25.0) as client:
            resp = await client.post(
                "https://api.openai.com/v1/audio/speech",
                headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                json={"model": "gpt-4o-mini-tts", "voice": voice, "input": text},
            )
            if resp.status_code == 200 and len(resp.content) > 1000:
                output_mp3.write_bytes(resp.content)
                return True
    except Exception:
        pass
    return False


async def _try_gtts_http(text: str, output_mp3: Path) -> bool:
    """Free Google Translate Vietnamese TTS fallback when Edge-TTS is temporarily rate-limited."""
    if not text or len(text) < 2:
        return False
    try:
        # Split long sentences into <= 180-char chunks for Google Translate TTS endpoint
        chunks: List[str] = []
        words = text.split()
        cur = ""
        for w in words:
            if len(cur) + len(w) + 1 <= 175:
                cur = f"{cur} {w}".strip()
            else:
                if cur:
                    chunks.append(cur)
                cur = w
        if cur:
            chunks.append(cur)

        audio_bytes = bytearray()
        async with httpx.AsyncClient(timeout=15.0, follow_redirects=True) as client:
            for ch in chunks:
                resp = await client.get(
                    "https://translate.google.com/translate_tts",
                    params={"ie": "UTF-8", "tl": "vi", "client": "tw-ob", "q": ch},
                    headers={"User-Agent": "Mozilla/5.0"},
                )
                if resp.status_code == 200 and len(resp.content) > 500:
                    audio_bytes.extend(resp.content)
                else:
                    return False
        if len(audio_bytes) > 800:
            output_mp3.write_bytes(bytes(audio_bytes))
            return True
    except Exception:
        pass
    return False


async def synthesize_tts(
    text: str,
    character_id: str,
    emotion: str,
    output_mp3: Path,
    fallback_duration: float = 5.2,
    voice_override: Optional[str] = None,
    rate_override: Optional[str] = None,
    pitch_override: Optional[str] = None,
) -> Tuple[Path, bool]:
    """
    Voice Studio Pro TTS Pipeline (Zero-Beep Reliable Edition):
    1. Tries ElevenLabs / OpenAI TTS if configured in Settings.
    2. Primary free engine: Microsoft Edge-TTS Neural with 3x retry + exponential backoff.
    3. Secondary free human-voice engine: Google Translate Vietnamese TTS.
    4. Offline fallback: soft ambient room-tone WAV (never harsh sine-wave beeps).
    """
    output_mp3.parent.mkdir(parents=True, exist_ok=True)
    # Strip any residual [tag] stage directions before speaking
    import re
    text = re.sub(r"\s+", " ", re.sub(r"\[[^\]]*\]", "", text)).strip()
    if not text:
        text = "Một khoảnh khắc lặng yên trôi qua."

    provider = str(settings_store.get("tts_provider", "edge-tts")).lower()
    el_key = str(settings_store.get("elevenlabs_api_key", "")).strip()
    oa_key = str(settings_store.get("openai_api_key", "")).strip()

    if provider == "elevenlabs" and el_key:
        if await _try_elevenlabs_tts(text, output_mp3, el_key):
            return output_mp3, True
    elif provider == "openai" and oa_key:
        if await _try_openai_tts(text, character_id, output_mp3, oa_key):
            return output_mp3, True

    base_voice, base_rate, base_pitch = CHARACTER_VOICE_SETTINGS.get(
        character_id, ("vi-VN-NamMinhNeural", "+0%", "+0Hz")
    )
    emo_rate, emo_pitch = EMOTION_PROSODY.get(emotion, ("+0%", "+0Hz"))
    voice = voice_override or base_voice
    rate = rate_override or (emo_rate if emo_rate != "+0%" else base_rate)
    pitch = pitch_override or (emo_pitch if emo_pitch != "+0Hz" else base_pitch)

    # Edge-TTS with 2 fast attempts (10s timeout) -> instant Google TTS Vietnamese fallback if Microsoft rate-limits
    for attempt in range(2):
        try:
            import edge_tts

            use_rate = rate if attempt == 0 else "+0%"
            use_pitch = pitch if attempt == 0 else "+0Hz"
            if output_mp3.exists():
                output_mp3.unlink(missing_ok=True)
            communicate = edge_tts.Communicate(text=text, voice=voice, rate=use_rate, pitch=use_pitch)
            await asyncio.wait_for(communicate.save(str(output_mp3)), timeout=10.0)
            if output_mp3.exists() and output_mp3.stat().st_size > 800:
                return output_mp3, True
        except Exception:
            if output_mp3.exists():
                output_mp3.unlink(missing_ok=True)
        await asyncio.sleep(0.35)

    # Secondary real human Vietnamese voice fallback (Google Translate TTS)
    if await _try_gtts_http(text, output_mp3):
        return output_mp3, True

    wav_path = output_mp3.with_suffix(".wav")
    await asyncio.to_thread(_generate_fallback_voice_wav, wav_path, fallback_duration, character_id)
    return wav_path, False


def _generate_fallback_voice_wav(output_wav: Path, duration: float, character_id: str) -> None:
    """Gentle near-silent room tone fallback when completely offline (no harsh robot beeps)."""
    sr = 22050
    n = int(sr * max(3.5, duration))
    rng = np.random.default_rng(abs(hash(character_id)) % 10000)
    sig = rng.normal(0.0, 0.002, n).astype(np.float32)
    pcm = np.clip(sig * 32767.0, -32768, 32767).astype(np.int16)
    with wave.open(str(output_wav), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


def generate_sfx_wav(sfx_type: str, output_wav: Path) -> Optional[Path]:
    """
    Synthesize crisp, realistic cinema SFX WAV clips (whoosh, sparkle, chime,
    heartbeat, dramatic_hit, footsteps, rain) to layer into each scene!
    """
    if not sfx_type or sfx_type == "none":
        return None
    sr = 22050
    dur = 1.4 if sfx_type in ("rain", "footsteps", "heartbeat") else 0.9
    n = int(sr * dur)
    t = np.linspace(0.0, dur, n, endpoint=False, dtype=np.float32)
    rng = np.random.default_rng(abs(hash(sfx_type)) % 100000)

    if sfx_type == "whoosh":
        noise = rng.normal(0.0, 1.0, n).astype(np.float32)
        env = np.sin(np.pi * t / dur) ** 2
        sig = np.convolve(noise, np.ones(9, dtype=np.float32) / 9.0, mode="same") * env * 0.35
    elif sfx_type == "sparkle":
        sig = np.zeros(n, dtype=np.float32)
        for idx, freq in enumerate([1046.5, 1318.5, 1568.0, 2093.0]):
            st = idx * 0.09
            mask = t >= st
            dt = np.where(mask, t - st, 0.0)
            sig += np.where(mask, np.sin(2 * np.pi * freq * dt) * np.exp(-dt * 7.5), 0.0) * 0.22
    elif sfx_type == "chime":
        sig = (
            np.sin(2 * np.pi * 880.0 * t) * 0.24
            + np.sin(2 * np.pi * 1320.0 * t) * 0.14
        ) * np.exp(-t * 4.5)
    elif sfx_type == "dramatic_hit":
        sweep = 110.0 * np.exp(-t * 4.5) + 38.0
        phase = 2 * np.pi * np.cumsum(sweep) / sr
        sig = np.sin(phase) * np.exp(-t * 3.8) * 0.55
    elif sfx_type == "heartbeat":
        b1 = np.exp(-((t - 0.15) / 0.045) ** 2) * np.sin(2 * np.pi * 58.0 * t)
        b2 = np.exp(-((t - 0.38) / 0.05) ** 2) * np.sin(2 * np.pi * 52.0 * t)
        b3 = np.exp(-((t - 0.92) / 0.045) ** 2) * np.sin(2 * np.pi * 58.0 * t)
        sig = (b1 + b2 * 0.8 + b3) * 0.45
    elif sfx_type == "footsteps":
        sig = np.zeros(n, dtype=np.float32)
        for step_t in (0.12, 0.52, 0.92):
            env = np.exp(-((t - step_t) / 0.03) ** 2)
            sig += rng.normal(0.0, 0.35, n).astype(np.float32) * env
    else:  # rain
        noise = rng.normal(0.0, 0.18, n).astype(np.float32)
        env = np.clip(t / 0.2, 0.0, 1.0) * np.clip((dur - t) / 0.3, 0.0, 1.0)
        sig = noise * env

    pcm = np.clip(sig * 32767.0, -32768, 32767).astype(np.int16)
    output_wav.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(output_wav), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())
    return output_wav


def convert_to_pcm_wav_and_measure(
    input_audio: Path,
    output_wav: Path,
    sfx_type: str = "none",
) -> Tuple[float, List[float]]:
    """
    Voice Studio Pro Mastering Chain:
    1. Converts TTS audio to mono 22050Hz 16-bit WAV with studio vocal chain:
       highpass 85Hz + warm vocal presence EQ + clarity boost + dynamic compressor!
    2. Layers scene SFX cleanly at the start of the clip if sfx_type != 'none'.
    3. Measures exact duration and extracts 10Hz RMS amplitude envelope for lip-sync.
    """
    ffmpeg = get_ffmpeg_path()
    sfx_wav = output_wav.with_name(f"{output_wav.stem}_sfx.wav")
    has_sfx = generate_sfx_wav(sfx_type, sfx_wav) is not None

    studio_vocal_af = (
        "highpass=f=85,"
        "equalizer=f=220:width_type=o:width=1.2:g=2.5,"
        "equalizer=f=3200:width_type=o:width=1.4:g=2.0,"
        "acompressor=threshold=-18dB:ratio=3:attack=15:release=180,"
        "alimiter=limit=0.95"
    )

    tmp_out = output_wav.with_name(f"{output_wav.stem}_mastered.wav")
    if has_sfx and sfx_wav.exists():
        cmd = [
            ffmpeg,
            "-y",
            "-i",
            str(input_audio),
            "-i",
            str(sfx_wav),
            "-filter_complex",
            f"[0:a]{studio_vocal_af}[v];[1:a]volume=0.25[s];[v][s]amix=inputs=2:duration=first:dropout_transition=1:normalize=0[out]",
            "-map",
            "[out]",
            "-ac",
            "1",
            "-ar",
            "22050",
            "-sample_fmt",
            "s16",
            str(tmp_out),
        ]
    else:
        cmd = [
            ffmpeg,
            "-y",
            "-i",
            str(input_audio),
            "-af",
            studio_vocal_af,
            "-ac",
            "1",
            "-ar",
            "22050",
            "-sample_fmt",
            "s16",
            str(tmp_out),
        ]

    try:
        subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)
        if tmp_out.exists():
            tmp_out.replace(output_wav)
    except Exception:
        if input_audio.resolve() != output_wav.resolve():
            subprocess.run(
                [ffmpeg, "-y", "-i", str(input_audio), "-ac", "1", "-ar", "22050", "-sample_fmt", "s16", str(output_wav)],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                check=True,
            )

    if sfx_wav.exists():
        sfx_wav.unlink(missing_ok=True)

    with wave.open(str(output_wav), "rb") as wf:
        sr = wf.getframerate()
        n_frames = wf.getnframes()
        raw = wf.readframes(n_frames)
    duration = n_frames / float(sr)

    samples = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    step = max(1, int(sr * 0.1))
    envelope: List[float] = []
    for i in range(0, len(samples), step):
        chunk = samples[i : i + step]
        if len(chunk) == 0:
            break
        rms = float(np.sqrt(np.mean(chunk * chunk)))
        envelope.append(rms)

    peak = max(envelope) if envelope else 1.0
    if peak > 1e-4:
        envelope = [round(min(1.0, v / peak), 3) for v in envelope]
    else:
        envelope = [0.0 for _ in envelope]

    return round(duration, 3), envelope


def generate_bgm_wav(style: str, total_duration: float, output_wav: Path) -> Path:
    return generate_mood_segmented_bgm_wav([("calm", total_duration)], output_wav)


def generate_mood_segmented_bgm_wav(
    segments: List[Tuple[str, float]],
    output_wav: Path,
) -> Path:
    sr = 22050
    mood_chords = {
        "calm": [
            (261.63, 329.63, 392.00, 493.88),
            (220.00, 261.63, 329.63, 392.00),
            (174.61, 220.00, 261.63, 329.63),
            (196.00, 246.94, 293.66, 392.00),
        ],
        "mystery": [
            (220.00, 261.63, 311.13, 392.00),
            (174.61, 207.65, 261.63, 329.63),
            (196.00, 233.08, 293.66, 349.23),
            (164.81, 196.00, 246.94, 329.63),
        ],
        "intense": [
            (146.83, 220.00, 293.66, 349.23),
            (130.81, 196.00, 261.63, 311.13),
            (116.54, 174.61, 233.08, 293.66),
            (110.00, 164.81, 220.00, 277.18),
        ],
        "emotional": [
            (293.66, 369.99, 440.00, 587.33),
            (246.94, 293.66, 369.99, 493.88),
            (196.00, 246.94, 293.66, 392.00),
            (220.00, 277.18, 329.63, 440.00),
        ],
    }

    merged: List[Tuple[str, float]] = []
    for mood, dur in segments:
        m = mood if mood in mood_chords else "calm"
        if merged and merged[-1][0] == m:
            merged[-1] = (m, merged[-1][1] + dur)
        else:
            merged.append((m, dur))

    total_dur = max(10.0, sum(d for _, d in merged) + 3.0)
    n_total = int(sr * total_dur)
    sig_l = np.zeros(n_total, dtype=np.float32)
    sig_r = np.zeros(n_total, dtype=np.float32)

    cursor_sec = 0.0
    for seg_idx, (mood, seg_dur) in enumerate(merged):
        dur = seg_dur + (3.0 if seg_idx == len(merged) - 1 else 0.0)
        start_i = int(cursor_sec * sr)
        n_seg = min(n_total - start_i, int(dur * sr))
        if n_seg <= 0:
            break
        t = np.linspace(0.0, n_seg / float(sr), n_seg, endpoint=False, dtype=np.float32)
        chords = mood_chords[mood]
        bar_sec = 2.6 if mood == "intense" else (3.5 if mood == "mystery" else 4.0)
        arp_step = 0.25 if mood == "intense" else 0.5

        sl = np.zeros(n_seg, dtype=np.float32)
        sr_ch = np.zeros(n_seg, dtype=np.float32)

        num_bars = int(math.ceil((n_seg / float(sr)) / bar_sec))
        for b_i in range(num_bars):
            bs = int(b_i * bar_sec * sr)
            be = min(n_seg, int((b_i + 1) * bar_sec * sr))
            if bs >= be:
                break
            lt = t[bs:be] - b_i * bar_sec
            chord = chords[b_i % len(chords)]

            pad_env = np.clip(lt / 0.3, 0.0, 1.0) * np.exp(-lt * 0.28)
            pad = np.zeros_like(lt)
            for freq in chord:
                pad += np.sin(2.0 * np.pi * freq * lt) * 0.13
                pad += np.sin(2.0 * np.pi * (freq * 0.5) * lt) * 0.08
            pad *= pad_env

            arp = np.zeros_like(lt)
            steps = int(bar_sec / arp_step)
            for st_i in range(steps):
                st = st_i * arp_step
                mask = lt >= st
                dt = np.where(mask, lt - st, 0.0)
                note_f = chord[st_i % len(chord)] * (2.0 if mood != "mystery" else 1.5)
                note_env = np.where(mask, np.exp(-dt * (6.0 if mood == "intense" else 4.2)), 0.0)
                arp += np.sin(2.0 * np.pi * note_f * dt) * note_env * (0.11 if mood == "intense" else 0.08)

            sl[bs:be] = pad + arp * 0.9
            sr_ch[bs:be] = pad * 0.95 + arp * 1.1

        fade_len = min(1.2, (n_seg / float(sr)) * 0.3)
        f_in = np.clip(t / max(0.05, fade_len), 0.0, 1.0)
        f_out = np.clip(((n_seg / float(sr)) - t) / max(0.05, fade_len), 0.0, 1.0)
        env = f_in * f_out * 0.42

        sig_l[start_i : start_i + n_seg] += sl * env
        sig_r[start_i : start_i + n_seg] += sr_ch * env
        cursor_sec += seg_dur

    stereo = np.stack([sig_l, sig_r], axis=1)
    pcm = np.clip(stereo * 32767.0, -32768, 32767).astype(np.int16)
    output_wav.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(output_wav), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())
    return output_wav
