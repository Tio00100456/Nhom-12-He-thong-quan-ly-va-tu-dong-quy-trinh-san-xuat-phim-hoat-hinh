"use client";

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2,
  FileCode2,
  Image as ImageIcon,
  Music,
  Subtitles,
  Terminal,
  X,
} from "lucide-react";
import { API_BASE, AgentId, JobSummary } from "@/types/studio";

interface AgentInspectorModalProps {
  agentId: AgentId | null;
  job: JobSummary | null;
  onClose: () => void;
}

const AGENT_TITLES: Record<AgentId, { title: string; subtitle: string }> = {
  showrunner: {
    title: "Showrunner / Biên kịch Agent",
    subtitle: "Kịch bản JSON phân cảnh (36–42 cảnh, thoại song ngữ Việt–Anh)",
  },
  art_designer: {
    title: "Art & Character Designer Agent",
    subtitle: "Bộ nhân vật 2D nhất quán (6 biểu cảm) & bối cảnh 2D Procedural",
  },
  voice_director: {
    title: "Voice & Audio Director Agent",
    subtitle: "Giọng đọc lồng tiếng phân vai (Edge-TTS) & Nhạc nền BGM",
  },
  animator: {
    title: "Animator & Subtitle Agent",
    subtitle: "Đồng bộ khẩu hình 10Hz, chuyển động camera & phụ đề song ngữ",
  },
  render_qa: {
    title: "Render & QA Producer Agent",
    subtitle: "Kiểm duyệt thời lượng 180–240 giây, Auto-Ducking & Nhật ký FFmpeg",
  },
};

export default function AgentInspectorModal({
  agentId,
  job,
  onClose,
}: AgentInspectorModalProps) {
  const [srtText, setSrtText] = useState<string | null>(null);

  useEffect(() => {
    if (agentId === "animator" && job?.job_id && job.subtitle_url) {
      fetch(`${API_BASE}/api/jobs/${job.job_id}/subtitles`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.srt) setSrtText(d.srt);
        })
        .catch(() => {});
    }
  }, [agentId, job?.job_id, job?.subtitle_url]);

  if (!agentId) return null;

  const meta = AGENT_TITLES[agentId];
  const agentState = job?.agents?.[agentId];

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-end"
      >
        <motion.div
          initial={{ x: "100%" }}
          animate={{ x: 0 }}
          exit={{ x: "100%" }}
          transition={{ type: "spring", damping: 28, stiffness: 280 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-2xl h-full bg-[#0F1629] border-l border-slate-700/80 shadow-2xl flex flex-col"
        >
          {/* Header */}
          <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-[#0B1020]">
            <div>
              <h3 className="text-base font-bold text-white">{meta.title}</h3>
              <p className="text-xs text-slate-400 mt-0.5">{meta.subtitle}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Summary Strip */}
          {agentState && (
            <div className="px-5 py-3 border-b border-slate-800/80 bg-slate-900/50 flex flex-wrap items-center gap-3 text-xs">
              <span className="px-2.5 py-1 rounded-md bg-slate-800 text-amber-300 font-mono uppercase text-[11px]">
                Status: {agentState.status}
              </span>
              <span className="px-2.5 py-1 rounded-md bg-slate-800 text-slate-200 font-mono text-[11px]">
                Progress: {Math.round(agentState.progress)}%
              </span>
              <span className="text-slate-300 truncate flex-1">
                {agentState.thought}
              </span>
            </div>
          )}

          {/* Body Content per Agent */}
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {!job ? (
              <div className="text-center py-16 text-slate-400 text-sm">
                Chưa có phiên sản xuất nào. Hãy bấm &quot;Bắt đầu Sản xuất&quot;
                ở bảng điều khiển bên trái!
              </div>
            ) : (
              <>
                {/* 1. Showrunner Inspector */}
                {agentId === "showrunner" && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-amber-300 uppercase">
                      <FileCode2 className="w-4 h-4" />
                      Kịch bản phân cảnh ({job.scenes.length} cảnh)
                    </div>
                    {job.scenes.length === 0 ? (
                      <p className="text-xs text-slate-400">
                        Đang chờ Showrunner viết kịch bản...
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {job.scenes.map((s) => (
                          <div
                            key={s.scene_id}
                            className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between font-mono text-[11px]">
                              <span className="text-amber-300 font-bold">
                                #{s.scene_id} • {s.chapter} • {s.character_name}
                              </span>
                              <span className="text-slate-400">
                                {s.duration}s | {s.character_pose} |{" "}
                                {s.camera_motion} | sfx:{s.sfx}
                              </span>
                            </div>
                            <p className="text-slate-100">{s.dialogue_vi}</p>
                            <p className="text-slate-400 italic">
                              {s.dialogue_en}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* 2. Art & Character Designer Inspector */}
                {agentId === "art_designer" && (
                  <div className="space-y-5">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-bold text-pink-300 uppercase mb-3">
                        <ImageIcon className="w-4 h-4" />
                        Bộ Nhân Vật 2D Nhất Quán ({job.characters.length} nhân
                        vật)
                      </div>
                      <div className="space-y-4">
                        {job.characters.map((c) => (
                          <div
                            key={c.character_id}
                            className="p-3 rounded-xl bg-slate-900/80 border border-slate-800"
                          >
                            <div className="text-xs font-bold text-white mb-2">
                              {c.name}{" "}
                              <span className="text-slate-400 font-normal">
                                — {c.role}
                              </span>
                            </div>
                            <div className="grid grid-cols-6 gap-2">
                              {Object.entries(c.expressions).map(
                                ([pose, url]) => (
                                  <div
                                    key={pose}
                                    className="bg-slate-950 rounded-lg p-1.5 border border-slate-800 text-center"
                                  >
                                    <img
                                      src={`${API_BASE}${url}`}
                                      alt={`${c.name} ${pose}`}
                                      className="w-full h-16 object-contain"
                                    />
                                    <div className="text-[9px] font-mono text-slate-400 mt-1">
                                      {pose}
                                    </div>
                                  </div>
                                )
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="text-xs font-bold text-pink-300 uppercase mb-2">
                        Bối cảnh 2D đã vẽ (
                        {job.scenes.filter((s) => s.background_url).length}/
                        {job.scenes.length})
                      </div>
                      <div className="grid grid-cols-4 gap-2">
                        {job.scenes
                          .filter((s) => s.background_url)
                          .slice(0, 12)
                          .map((s) => (
                            <div
                              key={s.scene_id}
                              className="rounded-lg overflow-hidden border border-slate-800 bg-slate-950"
                            >
                              <img
                                src={`${API_BASE}${s.background_url}`}
                                alt={`BG ${s.scene_id}`}
                                className="w-full aspect-[9/16] object-cover"
                              />
                              <div className="p-1 text-[9px] font-mono text-slate-400 truncate">
                                #{s.scene_id} {s.background_theme}
                              </div>
                            </div>
                          ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* 3. Voice & Audio Director Inspector */}
                {agentId === "voice_director" && (
                  <div className="space-y-4">
                    {job.bgm_url && (
                      <div className="p-3.5 rounded-xl bg-sky-500/10 border border-sky-500/30 space-y-2">
                        <div className="flex items-center gap-2 text-xs font-bold text-sky-300">
                          <Music className="w-4 h-4" />
                          Nhạc nền BGM (Procedural — Auto-Ducking)
                        </div>
                        <audio
                          controls
                          src={`${API_BASE}${job.bgm_url}`}
                          className="w-full h-9"
                        />
                      </div>
                    )}

                    <div className="space-y-2">
                      <div className="text-xs font-bold text-sky-300 uppercase">
                        Track Giọng Lồng Tiếng (
                        {job.scenes.filter((s) => s.audio_url).length}/
                        {job.scenes.length})
                      </div>
                      {job.scenes
                        .filter((s) => s.audio_url)
                        .map((s) => (
                          <div
                            key={s.scene_id}
                            className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1.5"
                          >
                            <div className="flex justify-between text-[11px]">
                              <span className="font-bold text-slate-200">
                                Cảnh {s.scene_id} — {s.character_name}
                              </span>
                              <span className="font-mono text-slate-400">
                                {(s.actual_duration ?? s.duration).toFixed(2)}s
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-300">
                              {s.dialogue_vi}
                            </p>
                            <audio
                              controls
                              src={`${API_BASE}${s.audio_url}`}
                              className="w-full h-8"
                            />
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                {/* 4. Animator & Subtitle Inspector */}
                {agentId === "animator" && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-3 gap-3">
                      <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                        <div className="text-[10px] text-slate-400">
                          Clips Rendered
                        </div>
                        <div className="text-lg font-bold text-purple-300 font-mono">
                          {job.scenes.filter((s) => s.clip_rendered).length}/
                          {job.scenes.length}
                        </div>
                      </div>
                      <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                        <div className="text-[10px] text-slate-400">
                          Lip-Sync Engine
                        </div>
                        <div className="text-lg font-bold text-amber-300 font-mono">
                          10Hz RMS
                        </div>
                      </div>
                      <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                        <div className="text-[10px] text-slate-400">
                          Output Spec
                        </div>
                        <div className="text-lg font-bold text-emerald-300 font-mono">
                          1080p 30fps
                        </div>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center gap-2 text-xs font-bold text-purple-300 uppercase mb-2">
                        <Subtitles className="w-4 h-4" />
                        Phụ đề Song ngữ (.SRT / .ASS)
                      </div>
                      <pre className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-[11px] font-mono text-slate-300 whitespace-pre-wrap max-h-96 overflow-y-auto">
                        {srtText ||
                          "Phụ đề song ngữ sẽ hiển thị tại đây khi Animator Agent chạy..."}
                      </pre>
                    </div>
                  </div>
                )}

                {/* 5. Render & QA Producer Inspector */}
                {agentId === "render_qa" && (
                  <div className="space-y-4">
                    <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-emerald-300 uppercase">
                        <CheckCircle2 className="w-4 h-4" />
                        Báo cáo Kiểm duyệt QA (3–4 phút)
                      </div>
                      {Object.keys(job.qa_report || {}).length === 0 ? (
                        <p className="text-xs text-slate-400">
                          Chờ Render & QA Agent hoàn tất ghép nối FFmpeg...
                        </p>
                      ) : (
                        <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                          {Object.entries(job.qa_report).map(([k, v]) => (
                            <div
                              key={k}
                              className="p-2 rounded-lg bg-slate-950/70 border border-slate-800 flex justify-between"
                            >
                              <span className="text-slate-400">{k}</span>
                              <span className="text-emerald-300 font-bold">
                                {String(v)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Agent Runtime Logs */}
                {agentState && agentState.logs.length > 0 && (
                  <div>
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-300 uppercase mb-2">
                      <Terminal className="w-3.5 h-3.5 text-amber-400" />
                      Nhật ký xử lý Agent
                    </div>
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 font-mono text-[11px] text-slate-300 space-y-1 max-h-48 overflow-y-auto">
                      {agentState.logs.map((line, i) => (
                        <div key={i} className="leading-relaxed">
                          <span className="text-slate-500 mr-2">
                            [{i + 1}]
                          </span>
                          {line}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
