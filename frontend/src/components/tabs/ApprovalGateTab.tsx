"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  CheckSquare,
  Download,
  FileEdit,
  Loader2,
  MessageCircle,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  XCircle,
} from "lucide-react";
import { API_BASE, JobSummary, SceneSpec } from "@/types/studio";

interface ApprovalGateTabProps {
  jobs: JobSummary[];
  onRefresh: () => void;
  onOpenInOffice: (jobId: string) => void;
}

export default function ApprovalGateTab({
  jobs,
  onRefresh,
  onOpenInOffice,
}: ApprovalGateTabProps) {
  const pendingJobs = jobs.filter(
    (j) =>
      j.status === "awaiting_script_approval" ||
      j.status === "awaiting_video_approval"
  );

  const [draftEdits, setDraftEdits] = useState<
    Record<
      string,
      Record<
        number,
        { dialogue_vi: string; dialogue_en: string; framing_mode: string }
      >
    >
  >({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rerenderKey, setRerenderKey] = useState<string | null>(null);
  const [rejectOpenId, setRejectOpenId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const handleReject = async (job: JobSummary, regenerate: boolean) => {
    setBusyId(job.job_id);
    try {
      await fetch(`${API_BASE}/api/jobs/${job.job_id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: rejectReason.trim(), regenerate }),
      });
      setRejectOpenId(null);
      setRejectReason("");
      onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (job: JobSummary) => {
    const ok = window.confirm(
      `Bạn có chắc muốn XÓA VĨNH VIỄN bản nháp [${job.job_id}] "${job.topic}" và toàn bộ file liên quan không?`
    );
    if (!ok) return;
    setBusyId(job.job_id);
    try {
      await fetch(`${API_BASE}/api/jobs/${job.job_id}`, { method: "DELETE" });
      onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const getSceneVal = (job: JobSummary, s: SceneSpec) => {
    const edited = draftEdits[job.job_id]?.[s.scene_id];
    return {
      dialogue_vi: edited?.dialogue_vi ?? s.dialogue_vi,
      dialogue_en: edited?.dialogue_en ?? s.dialogue_en,
      framing_mode: edited?.framing_mode ?? s.framing_mode ?? "character_center",
    };
  };

  const setSceneVal = (
    jobId: string,
    scene: SceneSpec,
    field: "dialogue_vi" | "dialogue_en" | "framing_mode",
    value: string
  ) => {
    setDraftEdits((prev) => ({
      ...prev,
      [jobId]: {
        ...(prev[jobId] || {}),
        [scene.scene_id]: {
          dialogue_vi:
            prev[jobId]?.[scene.scene_id]?.dialogue_vi ?? scene.dialogue_vi,
          dialogue_en:
            prev[jobId]?.[scene.scene_id]?.dialogue_en ?? scene.dialogue_en,
          framing_mode:
            prev[jobId]?.[scene.scene_id]?.framing_mode ??
            scene.framing_mode ??
            "character_center",
          [field]: value,
        },
      },
    }));
  };

  const handlePartialRerender = async (job: JobSummary, scene: SceneSpec) => {
    const key = `${job.job_id}:${scene.scene_id}`;
    setRerenderKey(key);
    try {
      const val = getSceneVal(job, scene);
      await fetch(
        `${API_BASE}/api/jobs/${job.job_id}/scenes/${scene.scene_id}/rerender`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(val),
        }
      );
      onRefresh();
    } finally {
      setRerenderKey(null);
    }
  };

  const handleSaveAndApprove = async (job: JobSummary) => {
    setBusyId(job.job_id);
    try {
      const editsForJob = draftEdits[job.job_id];
      if (job.status === "awaiting_script_approval" && editsForJob) {
        const scenesPayload = Object.entries(editsForJob).map(([sid, val]) => ({
          scene_id: Number(sid),
          dialogue_vi: val.dialogue_vi,
          dialogue_en: val.dialogue_en,
        }));
        await fetch(`${API_BASE}/api/jobs/${job.job_id}/scenes`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ scenes: scenesPayload }),
        });
      }

      await fetch(`${API_BASE}/api/jobs/${job.job_id}/approve`, {
        method: "POST",
      });
      onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="h-full overflow-y-auto p-6 bg-[#0B0F1A] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-extrabold text-white flex items-center gap-2">
            <CheckSquare className="w-5 h-5 text-amber-400" />
            Cổng Phê Duyệt &amp; Sửa Lẻ Từng Phân Cảnh (Approval Gate)
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Chỉnh sửa lời thoại, đổi góc quay (3 chế độ) hoặc bấm <strong>&quot;Tạo lại cảnh này&quot;</strong> để Partial Re-render đúng 1 phân cảnh lẻ mà không mất các cảnh khác.
          </p>
        </div>
        <span className="px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/35 text-amber-300 text-xs font-mono font-bold">
          {pendingJobs.length} mục chờ duyệt
        </span>
      </div>

      {pendingJobs.length === 0 ? (
        <div className="p-16 text-center rounded-2xl bg-[#0F1524] border border-slate-800 space-y-2">
          <CheckCircle2 className="w-10 h-10 text-emerald-400/60 mx-auto" />
          <p className="text-sm font-bold text-slate-200">
            Không có bản nháp nào đang chờ phê duyệt!
          </p>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Bật công tắc <strong>Cổng Phê Duyệt (HITL)</strong> ở cột trái Văn phòng AI 3D trước khi bấm sản xuất để duyệt &amp; sửa lẻ từng cảnh tại đây (hoặc duyệt từ xa qua Zalo <code className="text-amber-300">/duyet</code>).
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {pendingJobs.map((job) => {
            const isScriptGate = job.status === "awaiting_script_approval";
            return (
              <div
                key={job.job_id}
                className="rounded-2xl bg-[#0F1524] border border-amber-400/40 overflow-hidden shadow-xl"
              >
                {/* Header */}
                <div className="px-5 py-4 bg-gradient-to-r from-amber-500/15 to-transparent border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 font-mono text-[10px] font-extrabold uppercase">
                        {isScriptGate
                          ? "1. DUYỆT KỊCH BẢN PHÂN CẢNH"
                          : "2. DUYỆT VIDEO THÀNH PHẨM & SỬA LẺ CẢNH"}
                      </span>
                      <span className="font-mono text-xs text-amber-300 font-bold">
                        {job.job_id}
                      </span>
                    </div>
                    <h2 className="text-sm font-bold text-white mt-1">
                      {job.topic}
                    </h2>
                    <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                      <MessageCircle className="w-3.5 h-3.5 text-sky-400" />
                      <span>
                        Zalo:{" "}
                        <code className="text-emerald-300 font-mono">
                          /duyet {job.job_id}
                        </code>{" "}
                        hoặc{" "}
                        <code className="text-rose-300 font-mono">
                          /khongduyet {job.job_id} | lý do
                        </code>
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenInOffice(job.job_id)}
                      className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                    >
                      Xem 3D
                    </button>
                    <button
                      type="button"
                      disabled={busyId === job.job_id}
                      onClick={() => handleSaveAndApprove(job)}
                      className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 shadow-lg shadow-emerald-500/20 transition cursor-pointer disabled:opacity-50"
                    >
                      <Save className="w-4 h-4" />
                      Phê duyệt (Approve)
                    </button>
                    <button
                      type="button"
                      disabled={busyId === job.job_id}
                      onClick={() =>
                        setRejectOpenId(
                          rejectOpenId === job.job_id ? null : job.job_id
                        )
                      }
                      className="px-3.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500 hover:text-white text-rose-300 border border-rose-500/50 text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                    >
                      <XCircle className="w-4 h-4" />
                      Không duyệt (Reject)
                    </button>
                    <button
                      type="button"
                      disabled={busyId === job.job_id}
                      onClick={() => handleDelete(job)}
                      className="p-2 rounded-xl bg-slate-900 hover:bg-rose-600 text-slate-400 hover:text-white border border-slate-700 transition cursor-pointer disabled:opacity-50"
                      title="Xóa vĩnh viễn bản nháp này"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Inline Reject Feedback Bar */}
                {rejectOpenId === job.job_id && (
                  <div className="px-5 py-3 bg-rose-950/50 border-b border-rose-500/30 flex flex-wrap items-center gap-2.5">
                    <input
                      type="text"
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="Nhập lý do từ chối hoặc yêu cầu chỉnh sửa (tùy chọn)..."
                      className="flex-1 min-w-[220px] rounded-xl bg-slate-950 border border-rose-500/40 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-rose-400"
                    />
                    <button
                      type="button"
                      onClick={() => handleReject(job, false)}
                      className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
                    >
                      Xác nhận Từ chối
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReject(job, true)}
                      className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold cursor-pointer"
                    >
                      Từ chối &amp; Viết lại bản mới
                    </button>
                  </div>
                )}

                {/* Body */}
                <div className="p-5 space-y-5">
                  {!isScriptGate && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start pb-5 border-b border-slate-800">
                      <div className="lg:col-span-3 flex flex-col items-center gap-2">
                        <div className="w-[190px] aspect-[9/16] rounded-2xl overflow-hidden bg-black border border-slate-700">
                          {job.video_url && (
                            <video
                              key={job.video_url}
                              src={`${API_BASE}${job.video_url}`}
                              controls
                              className="w-full h-full object-cover"
                            />
                          )}
                        </div>
                        {job.preview_mobile_url && (
                          <a
                            href={`${API_BASE}${job.preview_mobile_url}`}
                            download
                            className="text-[11px] text-sky-300 hover:underline flex items-center gap-1"
                          >
                            <Download className="w-3 h-3" />
                            Tải bản Mobile 480p (
                            {String(job.video_specs?.mobile_preview_mb ?? "--")} MB)
                          </a>
                        )}
                      </div>

                      {/* Publishing Kit Preview */}
                      <div className="lg:col-span-9 space-y-3">
                        <div className="flex items-center gap-2 text-xs font-bold text-amber-300 uppercase">
                          <Sparkles className="w-4 h-4" />
                          Publishing Kit Tự Động (Thumbnail + 3 Tiêu đề + SEO)
                        </div>
                        {job.publishing_kit?.titles && (
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            {job.publishing_kit.thumbnail_url && (
                              <div className="rounded-xl overflow-hidden border border-slate-700 bg-slate-950">
                                <img
                                  src={`${API_BASE}${job.publishing_kit.thumbnail_url}`}
                                  alt="Thumbnail"
                                  className="w-full aspect-[9/16] object-cover max-h-56"
                                />
                              </div>
                            )}
                            <div className="md:col-span-2 space-y-2 text-xs">
                              <div className="font-bold text-slate-200">
                                3 Gợi ý Tiêu đề thu hút:
                              </div>
                              {job.publishing_kit.titles.map((t, i) => (
                                <div
                                  key={i}
                                  className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-amber-200"
                                >
                                  {i + 1}. {t}
                                </div>
                              ))}
                              <div className="flex flex-wrap gap-1 pt-1">
                                {(job.publishing_kit.hashtags || []).map((h, i) => (
                                  <span
                                    key={i}
                                    className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 font-mono text-[10px]"
                                  >
                                    {h}
                                  </span>
                                ))}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Per-Scene Editor + Partial Re-render */}
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                      <FileEdit className="w-4 h-4" />
                      Biên tập &amp; Partial Scene Re-render ({job.scenes.length} phân cảnh)
                    </div>
                    <div className="max-h-[420px] overflow-y-auto space-y-2.5 pr-1">
                      {job.scenes.map((s) => {
                        const val = getSceneVal(job, s);
                        const isRerendering =
                          rerenderKey === `${job.job_id}:${s.scene_id}`;
                        return (
                          <div
                            key={s.scene_id}
                            className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                              <span className="text-amber-300 font-bold">
                                Cảnh #{s.scene_id}/{job.scenes.length} • {s.chapter} •{" "}
                                {s.character_name}
                              </span>
                              <div className="flex items-center gap-2">
                                <span className="px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 text-[10px]">
                                  BGM: {s.bgm_mood || "calm"}
                                </span>
                                <select
                                  value={val.framing_mode}
                                  onChange={(e) =>
                                    setSceneVal(
                                      job.job_id,
                                      s,
                                      "framing_mode",
                                      e.target.value
                                    )
                                  }
                                  className="rounded bg-slate-950 border border-slate-700 px-1.5 py-0.5 text-[10px] text-sky-300"
                                >
                                  <option value="character_center">
                                    Góc quay: Nhân vật giữa
                                  </option>
                                  <option value="character_corner_with_scenery">
                                    Góc quay: Góc dưới + Bối cảnh
                                  </option>
                                  <option value="broll_fullscreen">
                                    Góc quay: B-Roll Toàn màn hình
                                  </option>
                                </select>

                                <button
                                  type="button"
                                  disabled={isRerendering}
                                  onClick={() => handlePartialRerender(job, s)}
                                  className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-400 hover:text-slate-950 text-amber-300 border border-amber-400/40 text-[10px] font-bold flex items-center gap-1 transition cursor-pointer disabled:opacity-50"
                                >
                                  {isRerendering ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <RefreshCw className="w-3 h-3" />
                                  )}
                                  Tạo lại cảnh này
                                </button>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                              <textarea
                                rows={2}
                                value={val.dialogue_vi}
                                onChange={(e) =>
                                  setSceneVal(
                                    job.job_id,
                                    s,
                                    "dialogue_vi",
                                    e.target.value
                                  )
                                }
                                className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-amber-400 resize-none"
                              />
                              <textarea
                                rows={2}
                                value={val.dialogue_en}
                                onChange={(e) =>
                                  setSceneVal(
                                    job.job_id,
                                    s,
                                    "dialogue_en",
                                    e.target.value
                                  )
                                }
                                className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300 italic focus:outline-none focus:border-sky-400 resize-none"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
