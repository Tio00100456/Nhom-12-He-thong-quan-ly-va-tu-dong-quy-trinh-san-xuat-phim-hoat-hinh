import math
import subprocess
import textwrap
from pathlib import Path
from typing import Dict, List, Tuple

from ..config import ASPECT_DIMENSIONS, FFMPEG_THREADS, get_ffmpeg_path
from ..models import SceneSpec


def _fmt_ass_time(sec: float) -> str:
    sec = max(0.0, sec)
    h = int(sec // 3600)
    m = int((sec % 3600) // 60)
    s = int(sec % 60)
    cs = int(round((sec - math.floor(sec)) * 100))
    if cs >= 100:
        cs = 99
    return f"{h}:{m:02d}:{s:02d}.{cs:02d}"


def _fmt_srt_time(sec: float) -> str:
    sec = max(0.0, sec)
    h = int(sec // 3600)
    m = int((sec % 3600) // 60)
    s = int(sec % 60)
    ms = int(round((sec - math.floor(sec)) * 1000))
    if ms >= 1000:
        ms = 999
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def _wrap_ass_text(text: str, width: int) -> str:
    import re
    cleaned = re.sub(r"\[[^\]]*\]", "", text)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    safe = cleaned.replace("{", "(").replace("}", ")").replace("\n", " ")
    lines = textwrap.wrap(safe, width=width)
    return r"\N".join(lines[:3])


def _ass_header(play_w: int, play_h: int, papercraft_label: bool = False) -> str:
    vi_size = 50 if play_h >= 1600 else 42
    en_size = 34 if play_h >= 1600 else 28
    vi_margin = 225 if play_h >= 1600 else 135
    en_margin = 105 if play_h >= 1600 else 52
    if papercraft_label:
        # Warm dark espresso & sepia ink printed cleanly onto the raised cream Paper Label Tag!
        return f"""[Script Info]
Title: AI Animation Studio Papercraft Paper Label Subtitles
ScriptType: v4.00+
PlayResX: {play_w}
PlayResY: {play_h}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: SubVI,Arial,{vi_size},&H000E1723,&H000000FF,&H00E8F5FA,&H00000000,-1,0,0,0,100,100,0,0,1,1,0,2,96,96,{vi_margin},1
Style: SubEN,Arial,{en_size},&H0033405C,&H000000FF,&H00E8F5FA,&H00000000,0,1,0,0,100,100,0,0,1,1,0,2,96,96,{en_margin},1
Style: Speaker,Arial,34,&H000E1723,&H000000FF,&H00E8F5FA,&HE6E8F5FA,-1,0,0,0,100,100,0,0,3,8,0,7,54,54,64,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    return f"""[Script Info]
Title: AI Animation Studio Bilingual Subtitles
ScriptType: v4.00+
PlayResX: {play_w}
PlayResY: {play_h}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: SubVI,Arial,{vi_size},&H0047D9FF,&H000000FF,&H00120E0A,&H90000000,-1,0,0,0,100,100,0,0,1,4,2,2,65,65,{vi_margin},1
Style: SubEN,Arial,{en_size},&H00FFFFFF,&H000000FF,&H00120E0A,&H90000000,0,0,0,0,100,100,0,0,1,3,2,2,65,65,{en_margin},1
Style: Speaker,Arial,34,&H00F8FAFC,&H000000FF,&H000F172A,&HA00F172A,-1,0,0,0,100,100,0,0,3,6,0,7,54,54,64,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""


def write_scene_ass(
    scene: SceneSpec,
    duration: float,
    aspect_ratio: str,
    out_path: Path,
    papercraft_label: bool = False,
) -> Path:
    play_w, play_h = ASPECT_DIMENSIONS.get(aspect_ratio, (1080, 1920))
    wrap_vi = 26 if play_w <= 1080 else 46
    wrap_en = 36 if play_w <= 1080 else 60

    start = _fmt_ass_time(0.08)
    end = _fmt_ass_time(max(0.5, duration - 0.12))
    vi_txt = _wrap_ass_text(scene.dialogue_vi, wrap_vi)
    en_txt = _wrap_ass_text(scene.dialogue_en, wrap_en)
    speaker_tag = f"{scene.chapter}  •  {scene.character_name}"

    content = _ass_header(play_w, play_h, papercraft_label=papercraft_label)
    content += f"Dialogue: 0,{start},{end},Speaker,,0,0,0,,{speaker_tag}\n"
    content += f"Dialogue: 1,{start},{end},SubVI,,0,0,0,,{vi_txt}\n"
    content += f"Dialogue: 1,{start},{end},SubEN,,0,0,0,,{en_txt}\n"

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(content, encoding="utf-8-sig")
    return out_path


def write_full_bilingual_subtitles(
    scenes: List[SceneSpec],
    aspect_ratio: str,
    ass_path: Path,
    srt_path: Path,
) -> Tuple[Path, Path]:
    play_w, play_h = ASPECT_DIMENSIONS.get(aspect_ratio, (1080, 1920))
    wrap_vi = 28 if play_w <= 1080 else 48
    wrap_en = 38 if play_w <= 1080 else 62

    ass_lines = [_ass_header(play_w, play_h)]
    srt_lines: List[str] = []

    cursor = 0.0
    for idx, scene in enumerate(scenes, start=1):
        dur = scene.actual_duration or scene.duration
        s_t = cursor + 0.08
        e_t = cursor + max(0.5, dur - 0.12)

        vi_txt = _wrap_ass_text(scene.dialogue_vi, wrap_vi)
        en_txt = _wrap_ass_text(scene.dialogue_en, wrap_en)
        ass_lines.append(f"Dialogue: 1,{_fmt_ass_time(s_t)},{_fmt_ass_time(e_t)},SubVI,,0,0,0,,{vi_txt}\n")
        ass_lines.append(f"Dialogue: 1,{_fmt_ass_time(s_t)},{_fmt_ass_time(e_t)},SubEN,,0,0,0,,{en_txt}\n")

        srt_lines.append(
            f"{idx}\n{_fmt_srt_time(s_t)} --> {_fmt_srt_time(e_t)}\n{scene.dialogue_vi}\n{scene.dialogue_en}\n\n"
        )
        cursor += dur

    ass_path.write_text("".join(ass_lines), encoding="utf-8-sig")
    srt_path.write_text("".join(srt_lines), encoding="utf-8")
    return ass_path, srt_path


def write_lipsync_concat_file(
    envelope: List[float],
    duration: float,
    sprite_states: Dict[str, Path],
    concat_path: Path,
) -> Path:
    step = 0.1
    total_steps = max(1, int(math.ceil(duration / step)))
    lines: List[str] = []
    last_path = sprite_states["m0"]

    for i in range(total_steps):
        amp = envelope[i] if i < len(envelope) else 0.0
        if i > 0 and i % 32 == 0 and amp < 0.25:
            chosen = sprite_states["blink"]
        elif amp >= 0.42:
            chosen = sprite_states["m2"]
        elif amp >= 0.14:
            chosen = sprite_states["m1"]
        else:
            chosen = sprite_states["m0"]

        p_str = chosen.resolve().as_posix().replace("'", r"'\''")
        lines.append(f"file '{p_str}'\n")
        lines.append(f"duration {step:.3f}\n")
        last_path = chosen

    last_str = last_path.resolve().as_posix().replace("'", r"'\''")
    lines.append(f"file '{last_str}'\n")
    concat_path.write_text("".join(lines), encoding="utf-8")
    return concat_path


def render_scene_clip(
    scene: SceneSpec,
    bg_path: Path,
    sprite_states: Dict[str, Path],
    voice_wav: Path,
    envelope: List[float],
    aspect_ratio: str,
    fps: int,
    work_dir: Path,
    out_mp4: Path,
    style: str = "papercraft_3d",
    label_tag_path: Path | None = None,
) -> Path:
    ffmpeg = get_ffmpeg_path()
    out_w, out_h = ASPECT_DIMENSIONS.get(aspect_ratio, (1080, 1920))
    dur = round(scene.actual_duration or scene.duration, 3)

    is_papercraft = style == "papercraft_3d"
    use_ai_fullframe = bool(getattr(scene, "use_ai_fullframe", False))
    far_p = bg_path.with_name(f"{bg_path.stem}_far.png")
    mid_p = bg_path.with_name(f"{bg_path.stem}_mid.png")
    fore_p = bg_path.with_name(f"{bg_path.stem}_fore.png")
    has_parallax = (not use_ai_fullframe) and is_papercraft and far_p.exists() and mid_p.exists() and fore_p.exists()
    use_label_tag = is_papercraft and label_tag_path is not None and label_tag_path.exists()

    work_dir.mkdir(parents=True, exist_ok=True)
    write_scene_ass(scene, dur, aspect_ratio, work_dir / "sub.ass", papercraft_label=use_label_tag)
    if not use_ai_fullframe and sprite_states:
        concat_file = write_lipsync_concat_file(envelope, dur, sprite_states, work_dir / "char_anim.txt")
    else:
        concat_file = None

    cam = scene.camera_motion
    if cam == "pan_left":
        crop_expr = f"crop={out_w}:{out_h}:x='(in_w-{out_w})*(1-min(1,t/{dur}))':y='(in_h-{out_h})/2'"
    elif cam == "pan_right":
        crop_expr = f"crop={out_w}:{out_h}:x='(in_w-{out_w})*min(1,t/{dur})':y='(in_h-{out_h})/2'"
    elif cam == "zoom_in":
        crop_expr = f"crop={out_w}:{out_h}:x='(in_w-{out_w})*(0.2+0.6*min(1,t/{dur}))':y='(in_h-{out_h})*(0.7-0.4*min(1,t/{dur}))'"
    elif cam == "zoom_out":
        crop_expr = f"crop={out_w}:{out_h}:x='(in_w-{out_w})*(0.8-0.6*min(1,t/{dur}))':y='(in_h-{out_h})*(0.3+0.4*min(1,t/{dur}))'"
    else:
        crop_expr = f"crop={out_w}:{out_h}:x='(in_w-{out_w})*(0.5+0.35*sin(PI*t/{dur}))':y='(in_h-{out_h})/2'"

    # Paper Theater Entrance Slide (first 0.45s: slide up / from left / from right) + rhythmic speaking bounce!
    framing = getattr(scene, "framing_mode", "character_center")
    char_h = int(out_h * (0.32 if framing == "character_corner_with_scenery" else 0.46))
    char_bottom_pad = int(out_h * (0.21 if is_papercraft else 0.19)) if out_h >= 1600 else int(out_h * 0.14)
    base_x = "W-w-36" if framing == "character_corner_with_scenery" else "(W-w)/2"
    base_y = f"H-h-{char_bottom_pad}+12*sin(2*PI*t/1.8)"

    if is_papercraft:
        ent = scene.scene_id % 3
        if ent == 0:
            # Slide up from bottom like a Paper Theater puppet
            ch_x = base_x
            ch_y = f"if(lt(t,0.45),H-(H-({base_y}))*(t/0.45),{base_y})"
        elif ent == 1:
            # Slide in from left wing
            ch_x = f"if(lt(t,0.45),-w+({base_x}+w)*(t/0.45),{base_x})"
            ch_y = base_y
        else:
            # Slide in from right wing
            ch_x = f"if(lt(t,0.45),W-(W-({base_x}))*(t/0.45),{base_x})"
            ch_y = base_y
    else:
        ch_x = base_x
        ch_y = base_y

    # Build FFmpeg inputs & Cinema / Parallax filtergraph
    inputs: List[str] = []
    fade_out_start = max(0.2, round(dur - 0.35, 3))
    cinema_fade = f"fade=t=in:st=0:d=0.35,fade=t=out:st={fade_out_start}:d=0.35"

    if use_ai_fullframe or concat_file is None:
        # Pure Cinema Full-Frame AI Illustration + Smooth Ken Burns + Gentle Fade-In/Fade-Out!
        inputs += ["-loop", "1", "-t", str(dur), "-i", str(bg_path.resolve())]
        inputs += ["-i", str(voice_wav.resolve())]
        voice_idx, tag_idx = 1, 2
        if use_label_tag:
            inputs += ["-loop", "1", "-t", str(dur), "-i", str(label_tag_path.resolve())]
        stage = f"[0:v]fps={fps},{crop_expr},format=rgba[stage];"
    elif has_parallax:
        # 0: far, 1: mid, 2: fore, 3: char, 4: voice, (5: label_tag)
        inputs += ["-loop", "1", "-t", str(dur), "-i", str(far_p.resolve())]
        inputs += ["-loop", "1", "-t", str(dur), "-i", str(mid_p.resolve())]
        inputs += ["-loop", "1", "-t", str(dur), "-i", str(fore_p.resolve())]
        char_idx, voice_idx, tag_idx = 3, 4, 5
        inputs += ["-f", "concat", "-safe", "0", "-i", str(concat_file.resolve())]
        inputs += ["-i", str(voice_wav.resolve())]
        if use_label_tag:
            inputs += ["-loop", "1", "-t", str(dur), "-i", str(label_tag_path.resolve())]

        dir_expr = f"min(1,t/{dur})" if scene.scene_id % 2 == 0 else f"(1-min(1,t/{dur}))"
        f_far = f"[0:v]fps={fps},crop={out_w}:{out_h}:x='(in_w-{out_w})*(0.3+0.35*{dir_expr})':y='(in_h-{out_h})*0.5',format=rgba[bg_far];"
        f_mid = f"[1:v]fps={fps},crop={out_w}:{out_h}:x='(in_w-{out_w})*(0.15+0.70*{dir_expr})':y='(in_h-{out_h})*0.5',format=rgba[bg_mid];"
        f_fore = f"[2:v]fps={fps},crop={out_w}:{out_h}:x='(in_w-{out_w})*{dir_expr}':y='(in_h-{out_h})*0.5',format=rgba[bg_fore];"

        if framing == "broll_fullscreen":
            stage = f"{f_far}{f_mid}{f_fore}[bg_far][bg_mid]overlay=0:0:shortest=1[l1];[l1][bg_fore]overlay=0:0:shortest=1[stage];"
        else:
            stage = (
                f"{f_far}{f_mid}{f_fore}"
                f"[bg_far][bg_mid]overlay=0:0:shortest=1[l1];"
                f"[{char_idx}:v]fps={fps},scale=-1:{char_h},format=rgba[ch];"
                f"[l1][ch]overlay=x='{ch_x}':y='{ch_y}':shortest=1[l2];"
                f"[l2][bg_fore]overlay=0:0:shortest=1[stage];"
            )
    else:
        inputs += ["-loop", "1", "-t", str(dur), "-i", str(bg_path.resolve())]
        inputs += ["-f", "concat", "-safe", "0", "-i", str(concat_file.resolve())]
        inputs += ["-i", str(voice_wav.resolve())]
        char_idx, voice_idx, tag_idx = 1, 2, 3
        if use_label_tag:
            inputs += ["-loop", "1", "-t", str(dur), "-i", str(label_tag_path.resolve())]

        if framing == "broll_fullscreen":
            stage = f"[0:v]fps={fps},{crop_expr},format=rgba[stage];"
        else:
            stage = (
                f"[0:v]fps={fps},{crop_expr},format=rgba[bg];"
                f"[{char_idx}:v]fps={fps},scale=-1:{char_h},format=rgba[ch];"
                f"[bg][ch]overlay=x='{ch_x}':y='{ch_y}':shortest=1[stage];"
            )

    if use_label_tag:
        filter_complex = (
            f"{stage}"
            f"[{tag_idx}:v]format=rgba[lbl];"
            f"[stage][lbl]overlay=0:0:shortest=1,ass=sub.ass,{cinema_fade},format=yuv420p[vout];"
            f"[{voice_idx}:a]apad=whole_dur={dur},atrim=0:{dur}[aout]"
        )
    else:
        filter_complex = (
            f"{stage}"
            f"[stage]ass=sub.ass,{cinema_fade},format=yuv420p[vout];"
            f"[{voice_idx}:a]apad=whole_dur={dur},atrim=0:{dur}[aout]"
        )

    cmd = [
        ffmpeg,
        "-y",
        *inputs,
        "-filter_complex",
        filter_complex,
        "-map",
        "[vout]",
        "-map",
        "[aout]",
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "23",
        "-r",
        str(fps),
        "-c:a",
        "aac",
        "-b:a",
        "128k",
        "-ar",
        "44100",
        "-ac",
        "2",
        "-threads",
        str(max(1, FFMPEG_THREADS // 2)),
        "-t",
        str(dur),
        str(out_mp4.resolve()),
    ]

    subprocess.run(
        cmd,
        cwd=str(work_dir.resolve()),
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
        check=True,
    )
    return out_mp4


def assemble_final_video_chunked(
    clip_paths: List[Path],
    bgm_wav: Path,
    total_duration: float,
    output_mp4: Path,
    chunk_size: int = 18,
) -> Tuple[Path, int]:
    """
    FFmpeg Chunked Rendering for 3–10 minute videos (up to 120 scenes):
    1. Groups clips into ~1.5-2 minute chapter chunks (18 clips/chunk) and stream-copies each chunk.
    2. Concatenates chapter chunks + mixes BGM with sidechaincompress auto-ducking into output_final.mp4.
    Prevents RAM spikes, file descriptor exhaustion, and timeouts on 8-10 minute renders.
    """
    ffmpeg = get_ffmpeg_path()
    chunks_dir = output_mp4.parent / "chunks"
    chunks_dir.mkdir(parents=True, exist_ok=True)

    chunk_files: List[Path] = []
    if len(clip_paths) > chunk_size:
        for idx in range(0, len(clip_paths), chunk_size):
            batch = clip_paths[idx : idx + chunk_size]
            c_idx = idx // chunk_size
            c_list = chunks_dir / f"chunk_{c_idx:02d}.txt"
            c_mp4 = chunks_dir / f"chunk_{c_idx:02d}.mp4"
            c_list.write_text(
                "".join(f"file '{p.resolve().as_posix()}'\n" for p in batch),
                encoding="utf-8",
            )
            subprocess.run(
                [
                    ffmpeg,
                    "-y",
                    "-f",
                    "concat",
                    "-safe",
                    "0",
                    "-i",
                    str(c_list.resolve()),
                    "-c",
                    "copy",
                    str(c_mp4.resolve()),
                ],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.PIPE,
                check=True,
            )
            chunk_files.append(c_mp4)
    else:
        chunk_files = list(clip_paths)

    master_list = output_mp4.parent / "master_concat.txt"
    master_list.write_text(
        "".join(f"file '{p.resolve().as_posix()}'\n" for p in chunk_files),
        encoding="utf-8",
    )

    # Cinematic Audio Mix with Dynamic Audio Swell:
    # Piano/Ambient BGM rises warmly during 0.6-1.1s dramatic pauses and tucks softly under narrator voice!
    audio_filter = (
        "[0:a]asplit=2[voice_sc][voice_mix];"
        "[1:a]volume=0.38,aloop=loop=-1:size=2e+09,atrim=0:"
        f"{total_duration:.3f}[bgm_raw];"
        "[bgm_raw][voice_sc]sidechaincompress=threshold=0.022:ratio=6:attack=35:release=650[bgm_ducked];"
        "[voice_mix][bgm_ducked]amix=inputs=2:duration=first:dropout_transition=2,alimiter=limit=0.95[aout]"
    )

    cmd = [
        ffmpeg,
        "-y",
        "-f",
        "concat",
        "-safe",
        "0",
        "-i",
        str(master_list.resolve()),
        "-i",
        str(bgm_wav.resolve()),
        "-filter_complex",
        audio_filter,
        "-map",
        "0:v",
        "-map",
        "[aout]",
        "-c:v",
        "copy",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-ar",
        "44100",
        "-movflags",
        "+faststart",
        "-shortest",
        str(output_mp4.resolve()),
    ]
    subprocess.run(
        cmd,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
        check=True,
    )
    return output_mp4, len(chunk_files)


# Backward-compatible alias
def assemble_final_video(
    clip_paths: List[Path],
    bgm_wav: Path,
    total_duration: float,
    output_mp4: Path,
) -> Path:
    mp4, _ = assemble_final_video_chunked(clip_paths, bgm_wav, total_duration, output_mp4)
    return mp4


def render_mobile_preview(input_mp4: Path, output_mobile_mp4: Path) -> Path:
    """
    Generate a lightweight 480p mobile preview (`preview_mobile.mp4`) for fast
    Zalo approval previews and mobile streaming.
    """
    ffmpeg = get_ffmpeg_path()
    cmd = [
        ffmpeg,
        "-y",
        "-i",
        str(input_mp4.resolve()),
        "-vf",
        "scale=480:-2",
        "-c:v",
        "libx264",
        "-preset",
        "ultrafast",
        "-crf",
        "30",
        "-c:a",
        "aac",
        "-b:a",
        "96k",
        "-movflags",
        "+faststart",
        "-threads",
        str(FFMPEG_THREADS),
        str(output_mobile_mp4.resolve()),
    ]
    subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, check=True)
    return output_mobile_mp4
