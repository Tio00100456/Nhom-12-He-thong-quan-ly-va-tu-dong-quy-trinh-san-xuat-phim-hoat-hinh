"use client";

import React, { useEffect, useState } from "react";
import {
  Bot,
  Clock,
  Cpu,
  Film,
  Layers,
  Lightbulb,
  Loader2,
  Play,
  ShieldCheck,
  Sparkles,
  Wifi,
  WifiOff,
  Zap,
} from "lucide-react";
import {
  API_BASE,
  AspectRatioType,
  BreakthroughIdea,
  GenreType,
  HealthInfo,
  JobSummary,
  ProductionRequest,
} from "@/types/studio";

interface ControlPanelProps {
  form: ProductionRequest;
  onChange: (next: ProductionRequest) => void;
  onStart: () => void;
  onAutoPilotJobCreated?: (job: JobSummary) => void;
  isRunning: boolean;
  health: HealthInfo | null;
}

const DURATION_PRESETS = [
  { label: "1 phút", sec: 60 },
  { label: "1.5 phút", sec: 90 },
  { label: "2 phút", sec: 120 },
  { label: "3 phút", sec: 180 },
];

const GENRES: { id: GenreType; label: string }[] = [
  { id: "healing_philosophy", label: "Triết lý / Chữa lành" },
  { id: "urban_mystery", label: "Bí ẩn đô thị / Phá án" },
  { id: "modern_fable", label: "Cổ tích hiện đại" },
  { id: "humanist_scifi", label: "Sci-Fi nhân văn" },
  { id: "hidden_history", label: "Góc khuất lịch sử" },
];

const RATIOS: { id: AspectRatioType; label: string; sub: string }[] = [
  { id: "9:16", label: "9:16", sub: "1080×1920" },
  { id: "16:9", label: "16:9", sub: "1920×1080" },
  { id: "1:1", label: "1:1", sub: "1080×1080" },
];

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function ControlPanel({
  form,
  onChange,
  onStart,
  onAutoPilotJobCreated,
  isRunning,
  health,
}: ControlPanelProps) {
  const [autoPilotOn, setAutoPilotOn] = useState(false);
  const [autoPilotBusy, setAutoPilotBusy] = useState(false);
  const [ideas, setIdeas] = useState<BreakthroughIdea[]>([]);
  const [brainstorming, setBrainstorming] = useState(false);

  useEffect(() => {
    fetch(`${API_BASE}/api/autopilot`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.autopilot) setAutoPilotOn(Boolean(d.autopilot.enabled));
      })
      .catch(() => {});
  }, []);

  const handleBrainstormIdeas = async () => {
    setBrainstorming(true);
    try {
      const res = await fetch(`${API_BASE}/api/ideas/brainstorm`, {
        method: "POST",
      });
      if (res.ok) {
        const data = await res.json();
        setIdeas(data.ideas || []);
      }
    } finally {
      setBrainstorming(false);
    }
  };

  const toggleAutoPilot = async () => {
    const next = !autoPilotOn;
    setAutoPilotOn(next);
    await fetch(`${API_BASE}/api/autopilot`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: next }),
    }).catch(() => {});
  };

  const triggerAutoPilotNow = async () => {
    setAutoPilotBusy(true);
    try {
      const res = await fetch(`${API_BASE}/api/autopilot`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: true, trigger_now: true }),
      });
      if (res.ok) {
        setAutoPilotOn(true);
        const data = await res.json();
        if (data.job && onAutoPilotJobCreated) {
          onAutoPilotJobCreated(data.job);
        }
      }
    } finally {
      setAutoPilotBusy(false);
    }
  };

  const [seriesList, setSeriesList] = React.useState<{ series_id: string; name: string }[]>([]);
  const [showCustomScript, setShowCustomScript] = React.useState(false);

  React.useEffect(() => {
    fetch(`${API_BASE}/api/series`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.series) setSeriesList(d.series);
      })
      .catch(() => {});
  }, []);

  const handleCreateQuickSeries = async () => {
    const name = window.prompt("Nhập tên Series / Bộ nhân vật mới (VD: Thám tử phố cổ):");
    if (!name || !name.trim()) return;
    const res = await fetch(`${API_BASE}/api/series`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim() }),
    });
    if (res.ok) {
      const data = await res.json();
      setSeriesList((prev) => [data.series, ...prev]);
      onChange({ ...form, series_id: data.series.series_id });
    }
  };

  const estScenes = Math.max(12, Math.min(32, Math.round(form.target_duration / 5.5)));

  return (
    <aside className="h-full flex flex-col bg-[#0F1524] border-r border-slate-800/80 overflow-y-auto">
      {/* Compact Engine Status Strip */}
      <div className="px-3.5 py-2.5 border-b border-slate-800/80 bg-[#0C111E] flex items-center justify-between text-[11px]">
        <span className="flex items-center gap-1.5 text-slate-300 font-semibold">
          {health?.status === "ok" ? (
            <>
              <Wifi className="w-3.5 h-3.5 text-emerald-400" />
              <span>Xưởng Papercraft 3D</span>
            </>
          ) : (
            <>
              <WifiOff className="w-3.5 h-3.5 text-rose-400" />
              <span>Đang kết nối...</span>
            </>
          )}
        </span>
        <span className="font-mono text-[10px] text-amber-300 font-bold">
          Ít nhưng Chất
        </span>
      </div>

      {/* Form Body */}
      <div className="p-3.5 space-y-3.5 flex-1">
        {/* Locked Signature Style Badge: Papercraft 3D Diorama */}
        <div className="p-2.5 rounded-xl bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-amber-500/15 border border-amber-400/50 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-400/20 border border-amber-400/50 flex items-center justify-center text-amber-300 shrink-0">
            <Layers className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-extrabold text-amber-200 leading-tight">
              Papercraft 3D Diorama (Độc bản)
            </div>
            <div className="text-[9px] text-slate-300 mt-0.5 leading-snug">
              Color Bible đồng nhất • Nhãn giấy • Giọng kể Prosody SSML
            </div>
          </div>
        </div>

        {/* Genre Selector (5 Emotional Storytelling Genres) */}
        <div>
          <label className="text-[11px] font-semibold text-slate-300 block mb-1">
            Thể loại kể chuyện (5 dòng cảm xúc)
          </label>
          <select
            value={form.genre}
            disabled={isRunning}
            onChange={(e) =>
              onChange({ ...form, genre: e.target.value as GenreType })
            }
            className="w-full rounded-xl bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-xs text-amber-100 focus:outline-none focus:border-amber-400 disabled:opacity-60"
          >
            {GENRES.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
              </option>
            ))}
          </select>
        </div>

        {/* Topic Input + Breakthrough Idea Brainstormer */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              Ý tưởng câu chuyện
            </label>
            <button
              type="button"
              disabled={isRunning || brainstorming}
              onClick={handleBrainstormIdeas}
              className="px-2 py-0.5 rounded-md bg-amber-500/20 hover:bg-amber-400 hover:text-slate-950 text-amber-300 border border-amber-400/40 text-[10px] font-bold flex items-center gap-1 transition cursor-pointer disabled:opacity-50"
            >
              {brainstorming ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Lightbulb className="w-3 h-3" />
              )}
              Gợi ý Ý tưởng Đột phá
            </button>
          </div>
          <textarea
            value={form.topic}
            onChange={(e) => onChange({ ...form, topic: e.target.value })}
            rows={3}
            disabled={isRunning}
            placeholder="Nhập ý tưởng câu chuyện hoặc bấm Gợi ý Ý tưởng Đột phá..."
            className="w-full rounded-xl bg-slate-900/90 border border-slate-700/80 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400/70 resize-none leading-relaxed disabled:opacity-60"
          />

          {/* Series / Character Bible & Custom Script Toggle */}
          <div className="mt-2 space-y-2">
            <div className="flex items-center gap-1.5">
              <select
                value={form.series_id || "series_default"}
                disabled={isRunning}
                onChange={(e) => onChange({ ...form, series_id: e.target.value })}
                className="flex-1 rounded-lg bg-slate-900 border border-slate-700 px-2 py-1 text-[10px] text-slate-200 focus:outline-none focus:border-sky-400"
                title="Chọn Series & Kho Nhân Vật (Character Bible)"
              >
                {seriesList.length === 0 ? (
                  <option value="series_default">Series: Hành Trình Kỳ Diệu</option>
                ) : (
                  seriesList.map((sr) => (
                    <option key={sr.series_id} value={sr.series_id}>
                      📚 {sr.name}
                    </option>
                  ))
                )}
              </select>
              <button
                type="button"
                disabled={isRunning}
                onClick={handleCreateQuickSeries}
                className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-sky-500 hover:text-slate-950 text-sky-300 text-[10px] font-bold cursor-pointer"
                title="Tạo Series / Character Bible mới"
              >
                + Series
              </button>
              <button
                type="button"
                disabled={isRunning}
                onClick={() => setShowCustomScript((v) => !v)}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                  showCustomScript || form.custom_script
                    ? "bg-amber-400 text-slate-950 border-amber-300"
                    : "bg-slate-800 text-slate-300 border-slate-700 hover:border-slate-500"
                }`}
              >
                Dán kịch bản
              </button>
            </div>

            {showCustomScript && (
              <textarea
                value={form.custom_script || ""}
                onChange={(e) => onChange({ ...form, custom_script: e.target.value })}
                rows={4}
                disabled={isRunning}
                placeholder="Dán trực tiếp câu chuyện / kịch bản của bạn vào đây (mỗi dòng hoặc câu là 1 phân cảnh, AI sẽ vẽ ảnh & lồng tiếng khớp 100% từng câu)..."
                className="w-full rounded-xl bg-slate-950 border border-amber-400/50 px-2.5 py-2 text-[11px] text-amber-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400 resize-y leading-relaxed"
              />
            )}
          </div>

          {/* Brainstormed 5-Genre Ideas List */}
          {ideas.length > 0 && (
            <div className="mt-2 space-y-1.5 max-h-44 overflow-y-auto pr-0.5">
              {ideas.map((idea) => (
                <button
                  key={idea.id}
                  type="button"
                  disabled={isRunning}
                  onClick={() =>
                    onChange({
                      ...form,
                      topic: idea.topic,
                      genre: idea.genre,
                      target_duration: idea.duration_sec,
                    })
                  }
                  className="w-full text-left p-2 rounded-lg bg-slate-900/95 hover:bg-slate-800 border border-slate-700/80 hover:border-amber-400/60 transition cursor-pointer space-y-0.5"
                >
                  <div className="flex items-center justify-between text-[9px] font-mono">
                    <span className="text-sky-300 font-bold truncate">
                      {idea.genre_label}
                    </span>
                    <span className="text-amber-300 shrink-0 ml-1">
                      ★ {idea.trend_score} • {idea.duration_sec / 60}p
                    </span>
                  </div>
                  <div className="text-[11px] font-bold text-white leading-snug line-clamp-2">
                    {idea.topic}
                  </div>
                  <div className="text-[9px] text-slate-400 line-clamp-1">
                    Hook: {idea.hook}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 1–3 Minute Target Duration Slider + Quick Presets */}
        <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
              <Clock className="w-3.5 h-3.5 text-emerald-400" />
              Thời lượng (1 – 3 phút)
            </label>
            <span className="font-mono text-xs font-bold text-amber-300 bg-amber-500/15 px-2 py-0.5 rounded-md border border-amber-400/30">
              {formatDuration(form.target_duration)}
            </span>
          </div>

          <input
            type="range"
            min={60}
            max={180}
            step={15}
            disabled={isRunning}
            value={form.target_duration}
            onChange={(e) =>
              onChange({ ...form, target_duration: Number(e.target.value) })
            }
            className="w-full accent-amber-400 cursor-pointer disabled:opacity-60"
          />

          <div className="grid grid-cols-4 gap-1.5">
            {DURATION_PRESETS.map((dp) => {
              const active = form.target_duration === dp.sec;
              return (
                <button
                  key={dp.sec}
                  type="button"
                  disabled={isRunning}
                  onClick={() => onChange({ ...form, target_duration: dp.sec })}
                  className={`py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                    active
                      ? "bg-amber-400 text-slate-950 border-amber-300"
                      : "bg-slate-950/70 text-slate-300 border-slate-700 hover:border-slate-500"
                  } disabled:opacity-50`}
                >
                  {dp.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 pt-1 border-t border-slate-800/80">
            <span>Cấu trúc điện ảnh:</span>
            <span className="text-sky-300 font-semibold">
              ~{estScenes} cảnh • Hook + Twist
            </span>
          </div>
        </div>

        {/* Aspect Ratio */}
        <div>
          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-200 mb-1.5">
            <Film className="w-3.5 h-3.5 text-pink-400" />
            Khung hình (Full HD 30fps)
          </label>
          <div className="grid grid-cols-3 gap-1.5">
            {RATIOS.map((r) => {
              const active = form.aspect_ratio === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  disabled={isRunning}
                  onClick={() => onChange({ ...form, aspect_ratio: r.id })}
                  className={`py-1.5 px-1 rounded-xl border text-center transition cursor-pointer ${
                    active
                      ? "bg-indigo-500/20 border-indigo-400 text-white"
                      : "bg-slate-900/70 border-slate-800 text-slate-400 hover:border-slate-700"
                  } disabled:opacity-60`}
                >
                  <div className="text-xs font-bold">{r.label}</div>
                  <div className="text-[9px] font-mono opacity-80">{r.sub}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Approval Gate Toggle */}
        <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            Cổng Phê Duyệt (HITL)
          </span>
          <button
            type="button"
            disabled={isRunning}
            onClick={() =>
              onChange({ ...form, require_approval: !form.require_approval })
            }
            className={`relative w-9 h-5 rounded-full transition-colors cursor-pointer ${
              form.require_approval ? "bg-emerald-400" : "bg-slate-700"
            } disabled:opacity-60`}
          >
            <span
              className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-slate-950 transition-transform ${
                form.require_approval ? "translate-x-4" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        {/* Autonomous CEO Auto-Pilot Mode */}
        <div className="p-2.5 rounded-xl bg-gradient-to-br from-amber-500/10 to-indigo-500/10 border border-amber-400/35 space-y-2">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-bold text-amber-200">
              <Bot className="w-3.5 h-3.5 text-amber-400" />
              Chế độ Tự Hành (Auto-Pilot)
            </span>
            <button
              type="button"
              onClick={toggleAutoPilot}
              className={`relative w-9 h-5 rounded-full transition-colors cursor-pointer ${
                autoPilotOn ? "bg-emerald-400" : "bg-slate-700"
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-slate-950 transition-transform ${
                  autoPilotOn ? "translate-x-4" : "translate-x-0"
                }`}
              />
            </button>
          </div>
          <button
            type="button"
            disabled={isRunning || autoPilotBusy}
            onClick={triggerAutoPilotNow}
            className="w-full py-1.5 px-2.5 rounded-lg bg-slate-900 hover:bg-amber-400 hover:text-slate-950 text-amber-300 border border-amber-400/40 text-[10px] font-bold flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-50"
          >
            {autoPilotBusy ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Zap className="w-3 h-3" />
            )}
            Tự Nghĩ Ý Tưởng &amp; Chạy Ngay
          </button>
        </div>

        {/* Simulation Mode Toggle */}
        <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
            <Cpu className="w-3.5 h-3.5 text-amber-400" />
            Simulation Mode
          </span>
          <button
            type="button"
            disabled={isRunning}
            onClick={() =>
              onChange({ ...form, simulation_mode: !form.simulation_mode })
            }
            className={`relative w-9 h-5 rounded-full transition-colors cursor-pointer ${
              form.simulation_mode ? "bg-amber-400" : "bg-slate-700"
            } disabled:opacity-60`}
          >
            <span
              className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-slate-950 transition-transform ${
                form.simulation_mode ? "translate-x-4" : "translate-x-0"
              }`}
            />
          </button>
        </div>
      </div>

      {/* Start Production CTA */}
      <div className="p-3.5 border-t border-slate-800/80 bg-[#0C111E]">
        <button
          type="button"
          onClick={onStart}
          disabled={isRunning || form.topic.trim().length < 3}
          className="w-full py-2.5 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition shadow-lg cursor-pointer bg-gradient-to-r from-amber-400 via-orange-400 to-amber-500 text-slate-950 hover:brightness-110 shadow-amber-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isRunning ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Đang sản xuất...
            </>
          ) : (
            <>
              <Play className="w-4 h-4 fill-slate-950" />
              Bắt đầu Sản xuất
            </>
          )}
        </button>
      </div>
    </aside>
  );
}
