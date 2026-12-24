"use client";

import React, { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import {
  Building2,
  CloudRain,
  Coffee,
  Compass,
  Eye,
  EyeOff,
  Film,
  Flame,
  Moon,
  PartyPopper,
  RotateCcw,
  Snowflake,
  Sparkles,
  Sun,
  Trophy,
  Video,
  Wallet,
} from "lucide-react";
import { AgentId, JobSummary } from "@/types/studio";
import {
  CAMPUS_ZONES,
  CampusEnvironmentState,
  CampusZoneConfig,
  CampusZoneId,
  DEFAULT_CAMERA_POS,
  DEFAULT_CAMERA_TARGET,
  FestiveEventType,
  STAFF_ROSTER,
  SeasonType,
  StaffMemberConfig,
  detectRealtimeEnvironment,
} from "./studio3d/studioLayout";
import type { CameraFocusGoal } from "./studio3d/StudioScene3D";
import type { StaffMoraleMap } from "./studio3d/AgentStations";
import VisualTimeline from "./VisualTimeline";

const StudioScene3D = dynamic(() => import("./studio3d/StudioScene3D"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex flex-col items-center justify-center bg-[#131B2E] text-slate-300 gap-2">
      <Sparkles className="w-7 h-7 text-amber-400 animate-spin" />
      <p className="text-xs font-mono">Đang khởi tạo Trụ sở Công ty AI 3D...</p>
    </div>
  ),
});

interface VirtualStudioCanvasProps {
  job: JobSummary | null;
  selectedAgent: AgentId | null;
  env: CampusEnvironmentState;
  moraleMap: StaffMoraleMap;
  budgetVnd?: number;
  companyBanner?: string | null;
  onCompanyAction?: (action: "milk_tea" | "party" | "open_payroll") => void;
  onChangeEnv: (next: CampusEnvironmentState) => void;
  onSelectAgent: (id: AgentId) => void;
}

export default function VirtualStudioCanvas({
  job,
  selectedAgent,
  env,
  moraleMap,
  budgetVnd = 3_000_000_000,
  companyBanner = null,
  onCompanyAction,
  onChangeEnv,
  onSelectAgent,
}: VirtualStudioCanvasProps) {
  const [cameraGoal, setCameraGoal] = useState<CameraFocusGoal | null>(null);
  const [activeZone, setActiveZone] = useState<CampusZoneId | "all">("all");
  const [followStaffId, setFollowStaffId] = useState<string | null>(null);
  const [showTimeline, setShowTimeline] = useState(false);
  const [xrayMode, setXrayMode] = useState(false);

  const handleFocusStaff = (staff: StaffMemberConfig) => {
    const [x, y, z] = staff.position;
    setActiveZone(staff.zone);
    setFollowStaffId(null);
    setCameraGoal({
      pos: [x + 5.5, y + 5.2, z + 6.0],
      target: [x, y + 0.85, z],
      nonce: Date.now(),
    });
    if (staff.linkedAgent !== "executive") {
      onSelectAgent(staff.linkedAgent);
    }
  };

  const handleFocusZone = (zone: CampusZoneConfig) => {
    setActiveZone(zone.id);
    setFollowStaffId(null);
    setCameraGoal({
      pos: zone.cameraPos,
      target: zone.cameraTarget,
      nonce: Date.now(),
    });
  };

  const handleResetIsometric = () => {
    setActiveZone("all");
    setFollowStaffId(null);
    setCameraGoal({
      pos: DEFAULT_CAMERA_POS,
      target: DEFAULT_CAMERA_TARGET,
      nonce: Date.now(),
    });
  };

  const studioXP = useMemo(() => {
    if (!job) return 0;
    const base = Math.round(job.overall_progress * 12);
    const sceneBonus = job.scenes.length * 10;
    const renderedBonus = job.scenes.filter((s) => s.clip_rendered).length * 15;
    return base + sceneBonus + renderedBonus;
  }, [job]);

  const setSeason = (season: SeasonType) =>
    onChangeEnv({
      ...env,
      season,
      weather: season === "winter" ? "snow" : env.weather === "snow" ? "sunny" : env.weather,
      autoRealtime: false,
    });

  const setEvent = (event: FestiveEventType) =>
    onChangeEnv({
      ...env,
      event,
      season: event === "christmas" ? "winter" : event === "tet" ? "spring" : env.season,
      weather: event === "christmas" ? "snow" : env.weather,
      timeOfDay: event === "halloween" || event === "mid_autumn" ? "night" : env.timeOfDay,
      autoRealtime: false,
    });

  return (
    <main className="h-full flex flex-col bg-[#131B2E] relative overflow-hidden">
      {/* Top Zone Fly-To Bar */}
      <div className="px-3 py-2 border-b border-slate-800/80 bg-[#0B0F1A]/90 backdrop-blur flex flex-wrap items-center justify-between z-20 gap-1.5">
        <div className="flex items-center gap-1 flex-wrap">
          <Building2 className="w-3.5 h-3.5 text-amber-400 mr-0.5" />
          <button
            type="button"
            onClick={handleResetIsometric}
            className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition cursor-pointer ${
              activeZone === "all"
                ? "bg-amber-400 text-slate-950 border-amber-300"
                : "bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500"
            }`}
          >
            Toàn cảnh
          </button>
          {CAMPUS_ZONES.map((z) => (
            <button
              key={z.id}
              type="button"
              onClick={() => handleFocusZone(z)}
              className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition cursor-pointer flex items-center gap-1 ${
                activeZone === z.id
                  ? "bg-slate-800 text-white border-amber-400"
                  : "bg-slate-900/90 text-slate-300 border-slate-700/80 hover:border-slate-500"
              }`}
            >
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: z.color }}
              />
              <span>{z.shortVi}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {job?.is_meeting && (
            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-400/40 animate-pulse">
              HỌP CHIẾN LƯỢC
            </span>
          )}
          {job?.status === "running" && !job.is_meeting && (
            <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-orange-500/20 text-amber-300 border border-orange-400/40">
              <Flame className="w-3 h-3 text-orange-400" />
              {Math.round(job.overall_progress)}%
            </span>
          )}
          <div className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/35 flex items-center gap-1 font-mono text-[10px] font-bold text-amber-300">
            <Trophy className="w-3 h-3 text-amber-400" />
            <span>{studioXP.toLocaleString()}</span>
          </div>
        </div>
      </div>

      {/* Overall Pipeline Progress Bar */}
      <div className="h-1 w-full bg-slate-900 z-20">
        <motion.div
          className="h-full bg-gradient-to-r from-amber-400 via-pink-500 to-emerald-400"
          initial={{ width: 0 }}
          animate={{ width: `${job?.overall_progress ?? 0}%` }}
          transition={{ duration: 0.4 }}
        />
      </div>

      {/* Interactive 3D Corporate Campus Viewport */}
      <div className="flex-1 relative min-h-0">
        <StudioScene3D
          job={job}
          selectedAgent={selectedAgent}
          cameraGoal={cameraGoal}
          followStaffId={followStaffId}
          xrayMode={xrayMode}
          onStopFollow={() => setFollowStaffId(null)}
          env={env}
          moraleMap={moraleMap}
          onFocusStaff={handleFocusStaff}
        />

        {/* Top-Right X-Ray + Follow-Cam + Timeline + Reset Isometric Controls */}
        <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5 flex-wrap justify-end">
          <button
            type="button"
            onClick={() => setXrayMode((v) => !v)}
            className={`px-2.5 py-1.5 rounded-xl border backdrop-blur shadow-lg text-[10px] font-bold flex items-center gap-1.5 transition cursor-pointer ${
              xrayMode
                ? "bg-emerald-400 text-slate-950 border-emerald-300"
                : "bg-slate-950/85 hover:bg-slate-800 text-emerald-300 border-emerald-500/40"
            }`}
            title="Bật/Tắt chế độ Nhìn Thấu xuyên mái & tường công ty"
          >
            {xrayMode ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            {xrayMode ? "Nhìn thấu: BẬT" : "Nhìn thấu"}
          </button>
          <div className="flex items-center gap-1 px-2 py-1 rounded-xl bg-slate-950/85 border border-sky-500/40 backdrop-blur shadow-lg">
            <Video className="w-3.5 h-3.5 text-sky-400" />
            <select
              value={followStaffId || ""}
              onChange={(e) => setFollowStaffId(e.target.value || null)}
              className="bg-transparent text-[10px] font-bold text-sky-200 focus:outline-none cursor-pointer"
              title="Bám sát nhân sự 24x32 Pixel Art"
            >
              <option value="" className="bg-slate-900">
                Follow-Cam: Tắt
              </option>
              {STAFF_ROSTER.map((st) => (
                <option key={st.id} value={st.id} className="bg-slate-900">
                  🎥 {st.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setShowTimeline((v) => !v)}
            className={`px-2.5 py-1.5 rounded-xl border backdrop-blur shadow-lg text-[10px] font-bold flex items-center gap-1.5 transition cursor-pointer ${
              showTimeline
                ? "bg-amber-400 text-slate-950 border-amber-300"
                : "bg-slate-950/85 hover:bg-slate-800 text-slate-200 border-slate-700"
            }`}
          >
            <Film className="w-3.5 h-3.5" />
            Timeline
          </button>

          <button
            type="button"
            onClick={handleResetIsometric}
            className="px-2.5 py-1.5 rounded-xl bg-slate-950/85 hover:bg-amber-400 hover:text-slate-950 text-amber-200 border border-amber-400/50 backdrop-blur shadow-lg text-[10px] font-bold flex items-center gap-1.5 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>

        {/* Company Action Toast Banner */}
        {companyBanner && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            className="absolute top-14 left-1/2 -translate-x-1/2 z-20 px-3.5 py-2 rounded-xl bg-amber-400/95 text-slate-950 font-bold text-xs shadow-2xl border border-amber-200 whitespace-nowrap"
          >
            {companyBanner}
          </motion.div>
        )}

        {/* Interactive CEO Company Actions Dock (Left-side floating bar) */}
        {onCompanyAction && (
          <div className="absolute left-3 top-1/2 -translate-y-1/2 z-10 flex flex-col gap-1.5 p-1.5 rounded-2xl bg-slate-950/88 border border-slate-700/80 backdrop-blur shadow-2xl">
            <div className="px-1.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-center">
              <div className="text-[8px] uppercase tracking-wider text-emerald-300 font-bold">
                Quỹ Công Ty
              </div>
              <div className="text-[10px] font-mono font-extrabold text-emerald-200">
                {(budgetVnd / 1_000_000_000).toFixed(2)} tỷ
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setXrayMode(true);
                onCompanyAction("milk_tea");
              }}
              className="px-2 py-1.5 rounded-xl bg-slate-900 hover:bg-amber-400 hover:text-slate-950 text-amber-200 border border-slate-700 text-[10px] font-bold flex items-center gap-1.5 transition cursor-pointer"
              title="Khao trà sữa & pizza toàn công ty (-5 triệu ₫) để hồi 100% tinh thần"
            >
              <Coffee className="w-3.5 h-3.5 shrink-0" />
              <span>Trà sữa</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setXrayMode(true);
                onCompanyAction("party");
              }}
              className="px-2 py-1.5 rounded-xl bg-slate-900 hover:bg-rose-400 hover:text-slate-950 text-rose-200 border border-slate-700 text-[10px] font-bold flex items-center gap-1.5 transition cursor-pointer"
              title="Tổ chức Tiệc ăn mừng & Mưa tiền toàn công ty (-20 triệu ₫)"
            >
              <PartyPopper className="w-3.5 h-3.5 shrink-0" />
              <span>Ăn mừng</span>
            </button>

            <button
              type="button"
              onClick={() => onCompanyAction("open_payroll")}
              className="px-2 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-400 hover:text-slate-950 text-emerald-200 border border-emerald-400/40 text-[10px] font-bold flex items-center gap-1.5 transition cursor-pointer"
              title="Mở bảng Phát Lương & Thưởng nóng"
            >
              <Wallet className="w-3.5 h-3.5 shrink-0" />
              <span>Phát lương</span>
            </button>
          </div>
        )}

        {/* Bottom 4-Season, Weather, Day/Night & Festive Event Override HUD */}
        <div className="absolute bottom-3 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          <div className="pointer-events-auto flex flex-wrap items-center gap-1 p-1.5 rounded-xl bg-slate-950/85 border border-slate-700/80 backdrop-blur shadow-xl text-[10px]">
            {/* Seasons */}
            {(
              [
                ["spring", "🌸 Xuân"],
                ["summer", "☀️ Hạ"],
                ["autumn", "🍁 Thu"],
                ["winter", "❄️ Đông"],
              ] as [SeasonType, string][]
            ).map(([s, lbl]) => (
              <button
                key={s}
                type="button"
                onClick={() => setSeason(s)}
                className={`px-1.5 py-0.5 rounded font-bold cursor-pointer transition ${
                  env.season === s
                    ? "bg-amber-400 text-slate-950"
                    : "text-slate-300 hover:bg-slate-800"
                }`}
              >
                {lbl}
              </button>
            ))}

            <span className="text-slate-700 mx-0.5">|</span>

            {/* Weather & Day/Night */}
            <button
              type="button"
              onClick={() =>
                onChangeEnv({
                  ...env,
                  weather: env.weather === "rain" ? "sunny" : "rain",
                  autoRealtime: false,
                })
              }
              className={`px-1.5 py-0.5 rounded font-bold flex items-center gap-1 cursor-pointer ${
                env.weather === "rain"
                  ? "bg-sky-400 text-slate-950"
                  : "text-slate-300 hover:bg-slate-800"
              }`}
              title="Bật/Tắt Mưa"
            >
              <CloudRain className="w-3 h-3" />
              Mưa
            </button>
            <button
              type="button"
              onClick={() =>
                onChangeEnv({
                  ...env,
                  weather: env.weather === "snow" ? "sunny" : "snow",
                  autoRealtime: false,
                })
              }
              className={`px-1.5 py-0.5 rounded font-bold flex items-center gap-1 cursor-pointer ${
                env.weather === "snow"
                  ? "bg-white text-slate-950"
                  : "text-slate-300 hover:bg-slate-800"
              }`}
              title="Bật/Tắt Tuyết rơi"
            >
              <Snowflake className="w-3 h-3" />
              Tuyết
            </button>
            <button
              type="button"
              onClick={() =>
                onChangeEnv({
                  ...env,
                  timeOfDay: env.timeOfDay === "night" ? "day" : "night",
                  autoRealtime: false,
                })
              }
              className={`px-1.5 py-0.5 rounded font-bold flex items-center gap-1 cursor-pointer ${
                env.timeOfDay === "night"
                  ? "bg-indigo-400 text-slate-950"
                  : "text-slate-300 hover:bg-slate-800"
              }`}
              title="Đổi Ngày / Đêm"
            >
              {env.timeOfDay === "night" ? (
                <Moon className="w-3 h-3" />
              ) : (
                <Sun className="w-3 h-3" />
              )}
              {env.timeOfDay === "night" ? "Đêm" : "Ngày"}
            </button>

            <span className="text-slate-700 mx-0.5">|</span>

            {/* Festive Events */}
            {(
              [
                ["christmas", "🎄 Noel"],
                ["tet", "🧧 Tết"],
                ["halloween", "🎃 Halloween"],
                ["mid_autumn", "🏮 Trung Thu"],
              ] as [FestiveEventType, string][]
            ).map(([ev, lbl]) => (
              <button
                key={ev}
                type="button"
                onClick={() => setEvent(env.event === ev ? "none" : ev)}
                className={`px-1.5 py-0.5 rounded font-bold cursor-pointer transition ${
                  env.event === ev
                    ? "bg-rose-500 text-white"
                    : "text-slate-300 hover:bg-slate-800"
                }`}
              >
                {lbl}
              </button>
            ))}

            <button
              type="button"
              onClick={() => onChangeEnv(detectRealtimeEnvironment())}
              className="px-1.5 py-0.5 rounded text-emerald-300 hover:bg-slate-800 font-mono cursor-pointer"
              title="Đồng bộ theo đồng hồ & mùa thực tế"
            >
              Auto
            </button>
          </div>

          <div className="hidden 2xl:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950/75 border border-slate-800 text-[10px] text-slate-400 backdrop-blur">
            <Compass className="w-3 h-3 text-sky-400" />
            <span>Trái: Xoay 360° • Cuộn: Zoom • Click nhân sự: Inspect</span>
          </div>
        </div>
      </div>

      {/* Collapsible Multi-Track Visual Timeline */}
      {showTimeline && (
        <VisualTimeline job={job} onClose={() => setShowTimeline(false)} />
      )}
    </main>
  );
}
