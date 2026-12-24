"use client";

import React, { useRef, useState } from "react";
import {
  Film,
  Loader2,
  Mic,
  Music,
  Pause,
  RefreshCw,
  Sparkles,
  Volume2,
  X,
} from "lucide-react";
import { API_BASE, JobSummary, SceneSpec } from "@/types/studio";

interface VisualTimelineProps {
  job: JobSummary | null;
  onClose: () => void;
}

const MOOD_COLORS: Record<string, string> = {
  calm: "bg-emerald-500/30 border-emerald-400/50 text-emerald-200",
  mystery: "bg-indigo-500/30 border-indigo-400/50 text-indigo-200",
  intense: "bg-rose-500/30 border-rose-400/50 text-rose-200",
  emotional: "bg-amber-500/30 border-amber-400/50 text-amber-200",
};

export default function VisualTimeline({ job, onClose }: VisualTimelineProps) {
  const [selectedScene, setSelectedScene] = useState<SceneSpec | null>(null);
  const [playingId, setPlayingId] = useState<number | null>(null);
  const [rerendering, setRerendering] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const scenes = job?.scenes ?? [];

  const togglePlay = (scene: SceneSpec) => {
    if (!scene.audio_url) return;
    if (playingId === scene.scene_id) {
      audioRef.current?.pause();
      setPlayingId(null);
      return;
    }
    audioRef.current?.pause();
    const audio = new Audio(`${API_BASE}${scene.audio_url}`);
    audio.onended = () => setPlayingId(null);
    audio.play().catch(() => setPlayingId(null));
    audioRef.current = audio;
    setPlayingId(scene.scene_id);
  };

  const quickUpdateScene = async (
    scene: SceneSpec,
    patch: { framing_mode?: string }
  ) => {
    if (!job) return;
    setRerendering(true);
    try {
      await fetch(
        `${API_BASE}/api/jobs/${job.job_id}/scenes/${scene.scene_id}/rerender`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        }
      );
    } finally {
      setRerendering(false);
    }
  };

  return (
    <div className="h-56 shrink-0 bg-[#0A0F1D] border-t border-slate-700/90 flex flex-col z-20">
      {/* Header */}
      <div className="px-3.5 py-1.5 bg-[#070B14] border-b border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[11px] font-bold text-white">
          <Film className="w-3.5 h-3.5 text-amber-400" />
          <span>Multi-Track Timeline ({scenes.length} cảnh)</span>
          {selectedScene && (
            <span className="text-[10px] font-mono text-amber-300 bg-amber-500/15 px-2 py-0.5 rounded border border-amber-400/30">
              Đang chọn: Cảnh #{selectedScene.scene_id} ({selectedScene.character_name})
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {selectedScene && (
            <>
              <select
                value={selectedScene.framing_mode || "character_center"}
                disabled={rerendering}
                onChange={(e) => {
                  const next = e.target.value as SceneSpec["framing_mode"];
                  setSelectedScene({ ...selectedScene, framing_mode: next });
                  quickUpdateScene(selectedScene, { framing_mode: next });
                }}
                className="rounded bg-slate-900 border border-slate-700 px-2 py-0.5 text-[10px] text-sky-300"
              >
                <option value="character_center">Góc: Nhân vật giữa</option>
                <option value="character_corner_with_scenery">Góc: Góc dưới + Bối cảnh</option>
                <option value="broll_fullscreen">Góc: B-Roll Toàn màn</option>
              </select>
              <button
                type="button"
                disabled={rerendering}
                onClick={() => quickUpdateScene(selectedScene, {})}
                className="px-2 py-0.5 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 text-[10px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                {rerendering ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <RefreshCw className="w-3 h-3" />
                )}
                Re-render cảnh
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Horizontal 4-Track Timeline */}
      {scenes.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-xs text-slate-500">
          Chưa có phân cảnh nào trên Timeline — bấm &quot;Bắt đầu Sản xuất&quot; để xem 4 track Hình ảnh / Voice / SFX / BGM!
        </div>
      ) : (
        <div className="flex-1 overflow-x-auto overflow-y-hidden p-2.5 flex flex-col gap-1.5">
          {/* Track 1: Video / Visuals */}
          <div className="flex items-center gap-1.5 min-w-max">
            <span className="w-16 shrink-0 text-[9px] font-mono font-bold text-slate-400 flex items-center gap-1">
              <Film className="w-3 h-3 text-pink-400" /> VIDEO
            </span>
            {scenes.map((s) => {
              const active = selectedScene?.scene_id === s.scene_id;
              return (
                <button
                  key={s.scene_id}
                  type="button"
                  onClick={() => setSelectedScene(s)}
                  className={`w-28 h-12 rounded-lg overflow-hidden border relative shrink-0 cursor-pointer transition ${
                    active
                      ? "border-amber-400 ring-1 ring-amber-400"
                      : "border-slate-700 hover:border-slate-500"
                  } bg-slate-900`}
                >
                  {s.background_url && (
                    <img
                      src={`${API_BASE}${s.background_url}`}
                      alt={`Scene ${s.scene_id}`}
                      className="w-full h-full object-cover opacity-85"
                    />
                  )}
                  <span className="absolute top-0.5 left-1 px-1 rounded bg-slate-950/80 text-[8px] font-mono font-bold text-amber-300">
                    #{s.scene_id} • {(s.actual_duration ?? s.duration).toFixed(1)}s
                  </span>
                  <span className="absolute bottom-0.5 right-1 px-1 rounded bg-slate-950/80 text-[8px] font-mono text-sky-300">
                    {s.framing_mode === "broll_fullscreen"
                      ? "B-Roll"
                      : s.framing_mode === "character_corner_with_scenery"
                      ? "Corner"
                      : "Center"}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Track 2: Voiceover */}
          <div className="flex items-center gap-1.5 min-w-max">
            <span className="w-16 shrink-0 text-[9px] font-mono font-bold text-slate-400 flex items-center gap-1">
              <Mic className="w-3 h-3 text-sky-400" /> VOICE
            </span>
            {scenes.map((s) => (
              <div
                key={s.scene_id}
                onClick={() => setSelectedScene(s)}
                className="w-28 h-7 px-1.5 rounded bg-sky-500/15 border border-sky-500/35 flex items-center justify-between gap-1 shrink-0 cursor-pointer"
              >
                <span className="text-[9px] text-sky-100 truncate">
                  {s.character_name}: {s.dialogue_vi}
                </span>
                {s.audio_url && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      togglePlay(s);
                    }}
                    className="text-amber-300 hover:text-white shrink-0 cursor-pointer"
                  >
                    {playingId === s.scene_id ? (
                      <Pause className="w-3 h-3" />
                    ) : (
                      <Volume2 className="w-3 h-3" />
                    )}
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* Track 3: SFX */}
          <div className="flex items-center gap-1.5 min-w-max">
            <span className="w-16 shrink-0 text-[9px] font-mono font-bold text-slate-400 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-400" /> SFX
            </span>
            {scenes.map((s) => (
              <div
                key={s.scene_id}
                className={`w-28 h-5 px-1.5 rounded border text-[9px] font-mono flex items-center justify-center shrink-0 ${
                  s.sfx && s.sfx !== "none"
                    ? "bg-amber-500/20 border-amber-400/40 text-amber-200"
                    : "bg-slate-900/60 border-slate-800 text-slate-600"
                }`}
              >
                {s.sfx && s.sfx !== "none" ? `✦ ${s.sfx}` : "—"}
              </div>
            ))}
          </div>

          {/* Track 4: BGM Mood */}
          <div className="flex items-center gap-1.5 min-w-max">
            <span className="w-16 shrink-0 text-[9px] font-mono font-bold text-slate-400 flex items-center gap-1">
              <Music className="w-3 h-3 text-emerald-400" /> BGM
            </span>
            {scenes.map((s) => {
              const mood = s.bgm_mood || "calm";
              return (
                <div
                  key={s.scene_id}
                  className={`w-28 h-5 px-1.5 rounded border text-[9px] font-mono flex items-center justify-center shrink-0 ${
                    MOOD_COLORS[mood] || MOOD_COLORS.calm
                  }`}
                >
                  ♪ {mood}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
