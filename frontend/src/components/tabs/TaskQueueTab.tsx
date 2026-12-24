"use client";

import React from "react";
import {
  ArrowUpCircle,
  Building2,
  ListTodo,
  Pause,
  Play,
  XCircle,
} from "lucide-react";
import { API_BASE, JobSummary } from "@/types/studio";

interface TaskQueueTabProps {
  jobs: JobSummary[];
  onRefresh: () => void;
  onOpenInOffice: (jobId: string) => void;
}

export default function TaskQueueTab({
  jobs,
  onRefresh,
  onOpenInOffice,
}: TaskQueueTabProps) {
  const callAction = async (jobId: string, action: "pause" | "resume" | "cancel" | "priority") => {
    await fetch(`${API_BASE}/api/jobs/${jobId}/${action}`, { method: "POST" });
    onRefresh();
  };

  const statusBadge = (status: JobSummary["status"]) => {
    switch (status) {
      case "running":
        return "bg-amber-500/20 text-amber-300 border-amber-400/40";
      case "paused":
        return "bg-slate-700 text-slate-200 border-slate-500";
      case "awaiting_script_approval":
      case "awaiting_video_approval":
        return "bg-pink-500/20 text-pink-300 border-pink-400/40";
      case "completed":
        return "bg-emerald-500/20 text-emerald-300 border-emerald-400/40";
      case "cancelled":
      case "failed":
        return "bg-rose-500/20 text-rose-300 border-rose-400/40";
      default:
        return "bg-sky-500/20 text-sky-300 border-sky-400/40";
    }
  };

  return (
    <div className="h-full overflow-y-auto p-6 bg-[#0B0F1A] space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-extrabold text-white flex items-center gap-2">
            <ListTodo className="w-5 h-5 text-sky-400" />
            Bảng Điều Phối Nhiệm Vụ (Task Queue & Pipeline Board)
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Theo dõi từng đầu việc của 5 AI Agent — hỗ trợ Tạm dừng, Ưu tiên, Hủy tác vụ hoặc nhảy thẳng vào Văn phòng 3D.
          </p>
        </div>
        <span className="font-mono text-xs px-3 py-1 rounded-lg bg-slate-900 border border-slate-800 text-slate-300">
          Tổng: {jobs.length} nhiệm vụ
        </span>
      </div>

      {jobs.length === 0 ? (
        <div className="p-16 text-center rounded-2xl bg-[#0F1524] border border-slate-800 text-slate-400 text-sm">
          Chưa có nhiệm vụ nào trong hàng đợi. Hãy giao việc từ Văn phòng 3D hoặc gửi lệnh <code className="text-amber-300">/taovideo</code> qua Zalo Bot!
        </div>
      ) : (
        <div className="rounded-2xl bg-[#0F1524] border border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900/90 text-slate-400 uppercase text-[10px] font-bold border-b border-slate-800">
                <tr>
                  <th className="px-4 py-3">Dự án / Chủ đề</th>
                  <th className="px-4 py-3">Nguồn</th>
                  <th className="px-4 py-3">Quy mô</th>
                  <th className="px-4 py-3">Trạng thái & Agent</th>
                  <th className="px-4 py-3 w-44">Tiến độ</th>
                  <th className="px-4 py-3 text-right">Điều khiển</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {jobs.map((j) => {
                  const activeThought = j.active_agent
                    ? j.agents?.[j.active_agent]?.thought
                    : null;
                  const renderedClips = j.scenes.filter((s) => s.clip_rendered).length;
                  return (
                    <tr key={j.job_id} className="hover:bg-slate-900/50 transition">
                      <td className="px-4 py-3.5 max-w-xs">
                        <div className="flex items-center gap-1.5">
                          {j.priority === "high" && (
                            <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-mono text-[9px] font-bold">
                              HIGH
                            </span>
                          )}
                          <span className="font-mono text-[10px] text-amber-300 font-bold">
                            {j.job_id}
                          </span>
                        </div>
                        <div className="font-semibold text-white truncate mt-0.5">
                          {j.topic}
                        </div>
                        {activeThought && (
                          <div className="text-[10px] text-slate-400 truncate mt-0.5">
                            💬 {activeThought}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3.5">
                        <span
                          className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-bold uppercase ${
                            j.created_via === "zalo"
                              ? "bg-sky-500/20 text-sky-300"
                              : "bg-slate-800 text-slate-300"
                          }`}
                        >
                          {j.created_via || "web"}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 font-mono text-[11px] text-slate-300">
                        <div>{Math.round(j.target_duration / 60)} phút ({j.aspect_ratio})</div>
                        <div className="text-[10px] text-slate-500">
                          {j.scenes.length} cảnh • {renderedClips} clip
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border uppercase ${statusBadge(
                            j.status
                          )}`}
                        >
                          {j.status}
                        </span>
                        {j.active_agent && (
                          <div className="text-[10px] font-mono text-slate-400 mt-1">
                            Agent: {j.active_agent}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="flex justify-between font-mono text-[10px] mb-1">
                          <span className="text-slate-400">Pipeline</span>
                          <span className="text-white font-bold">
                            {Math.round(j.overall_progress)}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all"
                            style={{ width: `${j.overall_progress}%` }}
                          />
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenInOffice(j.job_id)}
                            className="px-2 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                            title="Xem trong Văn phòng 3D"
                          >
                            <Building2 className="w-3 h-3" />
                            3D
                          </button>

                          {j.status === "running" && (
                            <button
                              type="button"
                              onClick={() => callAction(j.job_id, "pause")}
                              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                              title="Tạm dừng"
                            >
                              <Pause className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {j.status === "paused" && (
                            <button
                              type="button"
                              onClick={() => callAction(j.job_id, "resume")}
                              className="p-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 cursor-pointer"
                              title="Tiếp tục"
                            >
                              <Play className="w-3.5 h-3.5" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => callAction(j.job_id, "priority")}
                            className={`p-1.5 rounded-lg cursor-pointer ${
                              j.priority === "high"
                                ? "bg-rose-500/25 text-rose-300"
                                : "bg-slate-800 hover:bg-slate-700 text-slate-300"
                            }`}
                            title="Ưu tiên / Bỏ ưu tiên"
                          >
                            <ArrowUpCircle className="w-3.5 h-3.5" />
                          </button>

                          {!["completed", "cancelled", "failed"].includes(j.status) && (
                            <button
                              type="button"
                              onClick={() => callAction(j.job_id, "cancel")}
                              className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 cursor-pointer"
                              title="Hủy tác vụ"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
