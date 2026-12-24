"use client";

import React, { useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  Film,
  Layers,
  Pause,
  Play,
  Volume2,
  Sparkles,
} from "lucide-react";
import { API_BASE, JobSummary, SceneSpec } from "@/types/studio";

interface PreviewPanelProps {
  job: JobSummary | null;
}

export default function PreviewPanel({ job }: PreviewPanelProps) {
  const [playingSceneId, setPlayingSceneId] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const toggleAudio = (scene: SceneSpec) => {
    if (!scene.audio_url) return;
    if (playingSceneId === scene.scene_id) {
      audioRef.current?.pause();
      setPlayingSceneId(null);
      return;
    }
    if (audioRef.current) {
      audioRef.current.pause();
    }
    const audio = new Audio(`${API_BASE}${scene.audio_url}`);
    audio.onended = () => setPlayingSceneId(null);
    audio.play().catch(() => setPlayingSceneId(null));
    audioRef.current = audio;
    setPlayingSceneId(scene.scene_id);
  };

  const finalVideoSrc = job?.video_url ? `${API_BASE}${job.video_url}` : null;
  const downloadHref = job?.job_id
    ? `${API_BASE}/api/jobs/${job.job_id}/download`
    : "#";

  return (
    <aside className="h-full flex flex-col bg-[#0F1524] border-l border-slate-800/80 overflow-hidden">
      {/* Top Section: Final Video Player / Live Monitor */}
      <div className="p-3.5 border-b border-slate-800/80 bg-[#0C111E]">
        <div className="flex items-center justify-between mb-2.5">
          <div className="flex items-center gap-1.5">
            <Film className="w-4 h-4 text-amber-400" />
            <h2 className="text-xs font-bold text-white uppercase tracking-wider">
              Live Preview & Render
            </h2>
          </div>
          {job?.final_duration && (
            <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
              {Math.floor(job.final_duration / 60)}:
              {Math.round(job.final_duration % 60)
                .toString()
                .padStart(2, "0")}{" "}
              • MP4
            </span>
          )}
        </div>

        {/* 9:16 Video Frame */}
        <div className="relative mx-auto w-full max-w-[210px] aspect-[9/16] rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 shadow-2xl flex items-center justify-center">
          {finalVideoSrc ? (
            <video
              key={finalVideoSrc}
              src={finalVideoSrc}
              controls
              playsInline
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="p-4 text-center space-y-2.5">
              <div className="w-11 h-11 mx-auto rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center">
                <Sparkles
                  className={`w-5 h-5 ${
                    job?.status === "running"
                      ? "text-amber-400 animate-pulse"
                      : "text-slate-600"
                  }`}
                />
              </div>
              <p className="text-[11px] font-semibold text-slate-300">
                {job?.status === "running"
                  ? `Đang sản xuất (${Math.round(job.overall_progress)}%)`
                  : "Màn hình Xuất Video 9:16"}
              </p>
              <p className="text-[10px] text-slate-500 leading-relaxed">
                Video hoạt hình Full HD 1080×1920 @ 30fps dài 3–4 phút sẽ phát
                tại đây khi Render Agent hoàn tất.
              </p>
              {job?.status === "running" && (
                <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-300"
                    style={{ width: `${job.overall_progress}%` }}
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Download Button */}
        {finalVideoSrc && (
          <div className="mt-3 space-y-1.5">
            <a
              href={downloadHref}
              download
              className="w-full py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 transition shadow-lg shadow-emerald-500/20"
            >
              <Download className="w-4 h-4" />
              Tải xuống MP4 ({String(job?.video_specs?.size_mb ?? "--")} MB)
            </a>
            <div className="flex items-center justify-center gap-2 text-[10px] font-mono text-slate-400">
              <span>{String(job?.video_specs?.resolution ?? "1080×1920")}</span>
              <span>•</span>
              <span>{String(job?.video_specs?.fps ?? 30)}fps</span>
              <span>•</span>
              <span>Auto-Duck BGM</span>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Section: Live Storyboard Stream */}
      <div className="flex-1 flex flex-col min-h-0">
        <div className="px-3.5 py-2.5 border-b border-slate-800/80 flex items-center justify-between bg-slate-900/40">
          <span className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
            <Layers className="w-3.5 h-3.5 text-sky-400" />
            Live Storyboard
          </span>
          <span className="text-[10px] font-mono text-slate-400">
            {job?.scenes.length ?? 0} cảnh
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
          {!job || job.scenes.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-4 text-slate-500">
              <Layers className="w-8 h-8 mb-2 opacity-30" />
              <p className="text-xs font-medium text-slate-400">
                Chưa có phân cảnh nào
              </p>
              <p className="text-[10px] mt-1">
                Bấm &quot;Bắt đầu Sản xuất&quot; để xem 36–42 cảnh hoạt hình
                xuất hiện theo thời gian thực.
              </p>
            </div>
          ) : (
            job.scenes.map((scene) => (
              <div
                key={scene.scene_id}
                className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800/90 hover:border-slate-700 transition space-y-2"
              >
                <div className="flex items-start gap-2.5">
                  {/* Mini 9:16 Thumbnail compositing background + character */}
                  <div className="relative w-12 h-20 rounded-lg overflow-hidden bg-slate-950 border border-slate-700/70 shrink-0 flex items-center justify-center">
                    {scene.background_url ? (
                      <>
                        <img
                          src={`${API_BASE}${scene.background_url}`}
                          alt={`Scene ${scene.scene_id}`}
                          className="w-full h-full object-cover"
                        />
                        {scene.character_url && (
                          <img
                            src={`${API_BASE}${scene.character_url}`}
                            alt={scene.character_name}
                            className="absolute bottom-1 left-1/2 -translate-x-1/2 h-12 object-contain drop-shadow"
                          />
                        )}
                      </>
                    ) : (
                      <span className="font-mono text-[10px] text-slate-500">
                        #{scene.scene_id}
                      </span>
                    )}
                    {scene.clip_rendered && (
                      <span
                        className="absolute top-0.5 right-0.5 bg-emerald-500 rounded-full p-0.5"
                        title="Đã render clip 1080p"
                      >
                        <CheckCircle2 className="w-2.5 h-2.5 text-slate-950" />
                      </span>
                    )}
                  </div>

                  {/* Scene Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] font-bold text-amber-300 truncate">
                        Cảnh {scene.scene_id} • {scene.character_name}
                      </span>
                      <span className="font-mono text-[9px] text-slate-400 shrink-0">
                        {(scene.actual_duration ?? scene.duration).toFixed(1)}s
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-100 leading-snug line-clamp-2 mt-0.5">
                      {scene.dialogue_vi}
                    </p>
                    <p className="text-[10px] text-slate-400 italic line-clamp-1 mt-0.5">
                      {scene.dialogue_en}
                    </p>

                    <div className="mt-1.5 flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1 flex-wrap">
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 text-sky-300 font-mono">
                          {scene.character_pose}
                        </span>
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 text-purple-300 font-mono">
                          {scene.camera_motion}
                        </span>
                      </div>
                      {scene.audio_url && (
                        <button
                          type="button"
                          onClick={() => toggleAudio(scene)}
                          className="p-1 rounded-md bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 transition cursor-pointer"
                          title="Nghe giọng thoại cảnh này"
                        >
                          {playingSceneId === scene.scene_id ? (
                            <Pause className="w-3 h-3" />
                          ) : (
                            <Volume2 className="w-3 h-3" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </aside>
  );
}
