"use client";

import React, { useEffect, useState } from "react";
import {
  Archive,
  Banknote,
  Building2,
  CheckSquare,
  Clapperboard,
  LayoutDashboard,
  ListTodo,
  MessageCircle,
  Settings,
  Volume2,
  VolumeX,
} from "lucide-react";
import { ExecutiveTabId, HealthInfo, JobSummary } from "@/types/studio";
import { soundEngine } from "@/lib/soundEngine";
import VoiceCommandButton from "./VoiceCommandButton";
import { CampusEnvironmentState } from "./studio3d/studioLayout";

interface ExecutiveNavBarProps {
  activeTab: ExecutiveTabId;
  onSelectTab: (tab: ExecutiveTabId) => void;
  runningCount: number;
  approvalCount: number;
  vaultCount: number;
  health: HealthInfo | null;
  onVoiceJobCreated: (job: JobSummary) => void;
  onVoiceEnvPatch: (patch: Partial<CampusEnvironmentState>) => void;
  onRefresh: () => void;
  onOpenPayroll: () => void;
}

const TABS: {
  id: ExecutiveTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "overview", label: "Tổng quan", icon: LayoutDashboard },
  { id: "office", label: "Văn phòng AI 3D", icon: Building2 },
  { id: "tasks", label: "Nhiệm vụ", icon: ListTodo },
  { id: "approvals", label: "Chờ phê duyệt", icon: CheckSquare },
  { id: "vault", label: "Kho dự án", icon: Archive },
  { id: "settings", label: "Cài đặt & Zalo Bot", icon: Settings },
];

export default function ExecutiveNavBar({
  activeTab,
  onSelectTab,
  runningCount,
  approvalCount,
  vaultCount,
  health,
  onVoiceJobCreated,
  onVoiceEnvPatch,
  onRefresh,
  onOpenPayroll,
}: ExecutiveNavBarProps) {
  const [sfx, setSfx] = useState(() => soundEngine.getState());

  useEffect(() => {
    return soundEngine.subscribe(setSfx);
  }, []);

  return (
    <header className="h-13 shrink-0 bg-[#0A0E19] border-b border-slate-800/90 px-4 flex items-center justify-between gap-3 z-30">
      {/* Studio Brand */}
      <div className="flex items-center gap-2.5 shrink-0">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-slate-950 shadow-md shadow-amber-500/20">
          <Clapperboard className="w-4 h-4" />
        </div>
        <div className="hidden sm:block">
          <div className="text-xs font-extrabold tracking-tight text-white leading-none">
            AI Anime Studio
          </div>
          <div className="text-[10px] text-amber-300/90 font-mono mt-0.5">
            Executive Virtual Office v2.0
          </div>
        </div>
      </div>

      {/* 6 Executive Navigation Tabs */}
      <nav className="flex items-center gap-1 overflow-x-auto no-scrollbar">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          const badge =
            t.id === "tasks" && runningCount > 0
              ? { count: runningCount, cls: "bg-sky-500 text-slate-950" }
              : t.id === "approvals" && approvalCount > 0
              ? { count: approvalCount, cls: "bg-amber-400 text-slate-950 animate-pulse" }
              : t.id === "vault" && vaultCount > 0
              ? { count: vaultCount, cls: "bg-slate-700 text-slate-200" }
              : null;

          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onSelectTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap border ${
                active
                  ? "bg-amber-400/15 text-amber-300 border-amber-400/60 shadow-sm shadow-amber-500/10"
                  : "bg-transparent text-slate-400 border-transparent hover:text-slate-100 hover:bg-slate-800/70"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
              {badge && (
                <span
                  className={`ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-mono font-extrabold ${badge.cls}`}
                >
                  {badge.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Right Controls: Payroll + SFX Volume + Voice AI + Zalo Status */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenPayroll}
          className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/30 border border-emerald-400/60 text-emerald-300 text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0"
          title="Phát Lương & Thưởng cho nhân viên"
        >
          <Banknote className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Phát Lương / Thưởng</span>
        </button>

        {/* Procedural Web Audio SFX Mute + Volume Slider */}
        <div className="hidden xl:flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-900 border border-slate-800">
          <button
            type="button"
            onClick={() => soundEngine.toggleMute()}
            className="text-slate-300 hover:text-amber-300 transition cursor-pointer"
            title={sfx.muted ? "Bật âm thanh SFX" : "Tắt âm thanh SFX"}
          >
            {sfx.muted || sfx.volume === 0 ? (
              <VolumeX className="w-3.5 h-3.5 text-rose-400" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
            )}
          </button>
          <input
            type="range"
            min={0}
            max={100}
            value={sfx.muted ? 0 : Math.round(sfx.volume * 100)}
            onChange={(e) => soundEngine.setVolume(Number(e.target.value) / 100)}
            className="w-14 h-1 accent-emerald-400 cursor-pointer"
            aria-label="Âm lượng SFX văn phòng"
          />
        </div>

        <VoiceCommandButton
          onJobCreated={onVoiceJobCreated}
          onEnvironmentPatch={onVoiceEnvPatch}
          onRefresh={onRefresh}
        />
        <button
          type="button"
          onClick={() => onSelectTab("settings")}
          className="hidden lg:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-sky-500/50 text-[11px] transition cursor-pointer shrink-0"
        >
          <MessageCircle
            className={`w-3.5 h-3.5 ${
              health?.zalo_connected ? "text-emerald-400" : "text-amber-400"
            }`}
          />
          <span className="text-slate-300 font-semibold">
            {health?.zalo_connected ? "Zalo Bot Live" : "Zalo Simulator"}
          </span>
        </button>
      </div>
    </header>
  );
}
