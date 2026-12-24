"use client";

import React from "react";
import {
  Activity,
  Building2,
  CheckCircle2,
  CheckSquare,
  Clock,
  Cpu,
  Film,
  Flame,
  MessageCircle,
  Sparkles,
} from "lucide-react";
import { ExecutiveTabId, OverviewData } from "@/types/studio";

interface OverviewTabProps {
  overview: OverviewData | null;
  onNavigate: (tab: ExecutiveTabId) => void;
  onSelectJobInOffice: (jobId: string) => void;
}

function formatTime(ts: number): string {
  return new Date(ts * 1000).toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export default function OverviewTab({
  overview,
  onNavigate,
  onSelectJobInOffice,
}: OverviewTabProps) {
  const kpis = overview?.kpis;
  const activities = overview?.activities ?? [];

  const cards = [
    {
      label: "Tổng video đã xuất bản",
      value: kpis?.total_videos ?? 0,
      sub: "Lưu trữ trong Kho dự án",
      icon: Film,
      color: "text-emerald-400",
      bg: "bg-emerald-500/10 border-emerald-500/25",
    },
    {
      label: "Nhiệm vụ đang chạy",
      value: kpis?.running_jobs ?? 0,
      sub: "5 AI Agent đang xử lý",
      icon: Flame,
      color: "text-amber-400",
      bg: "bg-amber-500/10 border-amber-500/25",
    },
    {
      label: "Dự án chờ phê duyệt",
      value: kpis?.pending_approvals ?? 0,
      sub: "Kịch bản & Video HITL",
      icon: CheckSquare,
      color: "text-pink-400",
      bg: "bg-pink-500/10 border-pink-500/25",
    },
    {
      label: "Thời lượng trung bình",
      value: kpis?.avg_duration_sec
        ? `${(kpis.avg_duration_sec / 60).toFixed(1)}p`
        : "0.0p",
      sub: `${kpis?.avg_duration_sec ?? 0}s / video`,
      icon: Clock,
      color: "text-sky-400",
      bg: "bg-sky-500/10 border-sky-500/25",
    },
  ];

  return (
    <div className="h-full overflow-y-auto p-6 bg-[#0B0F1A] space-y-6">
      {/* Welcome Banner */}
      <div className="p-5 rounded-2xl bg-gradient-to-r from-amber-500/15 via-indigo-500/10 to-sky-500/15 border border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-extrabold text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-400" />
            Trung Tâm Điều Hành — AI Anime Studio
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            Giám sát toàn bộ 4 phòng ban AI 3D, hàng đợi sản xuất 3–10 phút, cổng phê duyệt và lệnh điều khiển từ Zalo Bot.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate("office")}
            className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
          >
            <Building2 className="w-4 h-4" />
            Vào Văn phòng 3D
          </button>
          <button
            type="button"
            onClick={() => onNavigate("settings")}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-sky-300 border border-sky-500/30 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
          >
            <MessageCircle className="w-4 h-4" />
            Mở Zalo Simulator
          </button>
        </div>
      </div>

      {/* 4 Primary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c, idx) => {
          const Icon = c.icon;
          return (
            <div
              key={idx}
              className={`p-4 rounded-2xl border ${c.bg} flex items-start justify-between`}
            >
              <div>
                <div className="text-xs font-semibold text-slate-300">
                  {c.label}
                </div>
                <div className="text-2xl font-extrabold text-white font-mono mt-1.5">
                  {c.value}
                </div>
                <div className="text-[11px] text-slate-400 mt-1">{c.sub}</div>
              </div>
              <div className={`p-2.5 rounded-xl bg-slate-950/60 ${c.color}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* System Telemetry + Live Activity Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left: Agent Load & Zalo Status */}
        <div className="p-5 rounded-2xl bg-[#0F1524] border border-slate-800 space-y-4">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
            <Cpu className="w-4 h-4 text-sky-400" />
            Tài nguyên Hệ thống & Zalo Bot
          </h2>

          <div className="space-y-3">
            {[
              { label: "CPU Pipeline / FFmpeg", val: kpis?.cpu_percent ?? 18, color: "bg-amber-400" },
              { label: "RAM Render Buffer", val: kpis?.ram_percent ?? 32, color: "bg-pink-500" },
              { label: "API Quota Khả dụng", val: kpis?.api_quota_remaining ?? 94, color: "bg-emerald-400" },
            ].map((m, i) => (
              <div key={i} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300">{m.label}</span>
                  <span className="font-mono font-bold text-white">{m.val}%</span>
                </div>
                <div className="h-2 rounded-full bg-slate-900 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${m.color} transition-all duration-500`}
                    style={{ width: `${m.val}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-800 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Kết nối Zalo Bot</span>
              <span
                className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-bold ${
                  kpis?.zalo_connected
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-amber-500/20 text-amber-300"
                }`}
              >
                {kpis?.zalo_connected ? "ĐÃ KẾT NỐI LIVE" : "CHẾ ĐỘ SIMULATOR"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Lịch báo cáo cuối ngày</span>
              <span className="font-mono text-sky-300 font-bold">
                Hàng ngày lúc {kpis?.daily_report_time ?? "21:00"}
              </span>
            </div>
          </div>

          {/* Department Load & API Quota */}
          {(overview?.department_metrics?.length ?? 0) > 0 && (
            <div className="pt-3 border-t border-slate-800 space-y-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Mức tải & API Quota từng Phòng Ban
              </div>
              {overview!.department_metrics!.map((d) => (
                <div key={d.id} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-200 font-semibold truncate">
                      {d.name}
                    </span>
                    <span className="font-mono text-[10px] text-slate-400 shrink-0 ml-2">
                      Tải {d.load_percent}% • Quota {d.quota_remaining}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${d.load_percent}%`,
                        backgroundColor: d.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right (2 cols): Live Activity Feed */}
        <div className="lg:col-span-2 p-5 rounded-2xl bg-[#0F1524] border border-slate-800 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-400" />
              Nhật ký Hoạt động Thời gian thực (Live Activity Feed)
            </h2>
            <span className="text-[10px] font-mono text-slate-400">
              {activities.length} sự kiện gần nhất
            </span>
          </div>

          <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
            {activities.length === 0 ? (
              <div className="text-center py-12 text-xs text-slate-500">
                Chưa có hoạt động nào. Hãy tạo video mới hoặc gửi lệnh từ Zalo Simulator!
              </div>
            ) : (
              activities.map((a) => (
                <div
                  key={a.id}
                  className="p-3 rounded-xl bg-slate-900/80 border border-slate-800/80 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold uppercase shrink-0 ${
                        a.category === "zalo"
                          ? "bg-sky-500/20 text-sky-300"
                          : a.category === "approval"
                          ? "bg-amber-500/20 text-amber-300"
                          : a.category === "pipeline"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-slate-800 text-slate-300"
                      }`}
                    >
                      {a.category}
                    </span>
                    <span className="text-slate-200 truncate">{a.message}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {a.job_id && (
                      <button
                        type="button"
                        onClick={() => onSelectJobInOffice(a.job_id!)}
                        className="text-[10px] font-mono text-amber-300 hover:underline cursor-pointer"
                      >
                        Xem 3D →
                      </button>
                    )}
                    <span className="font-mono text-[10px] text-slate-500">
                      {formatTime(a.timestamp)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Recent Jobs Quick Summary */}
      {(overview?.jobs?.length ?? 0) > 0 && (
        <div className="p-5 rounded-2xl bg-[#0F1524] border border-slate-800">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-3 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-amber-400" />
            Dự án gần đây
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {overview!.jobs.slice(0, 6).map((j) => (
              <div
                key={j.job_id}
                onClick={() => onSelectJobInOffice(j.job_id)}
                className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 hover:border-amber-400/50 transition cursor-pointer space-y-1.5"
              >
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span className="text-amber-300 font-bold">{j.job_id}</span>
                  <span className="uppercase text-slate-400">{j.status}</span>
                </div>
                <p className="text-xs font-semibold text-white line-clamp-1">
                  {j.topic}
                </p>
                <div className="flex items-center justify-between text-[10px] text-slate-400">
                  <span>{Math.round(j.target_duration / 60)} phút • {j.scenes.length} cảnh</span>
                  <span className="font-mono text-emerald-300">{Math.round(j.overall_progress)}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
