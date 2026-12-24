"use client";

import React, { useState } from "react";
import {
  Archive,
  Copy,
  Download,
  FileJson,
  Play,
  Search,
  Subtitles,
  Trash2,
  X,
} from "lucide-react";
import { API_BASE, JobSummary } from "@/types/studio";

interface ProjectVaultTabProps {
  jobs: JobSummary[];
  onDuplicateSuccess: (newJob: JobSummary) => void;
  onRefresh: () => void;
}

export default function ProjectVaultTab({
  jobs,
  onDuplicateSuccess,
  onRefresh,
}: ProjectVaultTabProps) {
  const [query, setQuery] = useState("");
  const [previewJob, setPreviewJob] = useState<JobSummary | null>(null);
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleDeleteVaultJob = async (job: JobSummary) => {
    const ok = window.confirm(
      `Xác nhận XÓA VĨNH VIỄN dự án [${job.job_id}] "${job.topic}"?\nThao tác này sẽ xóa sạch file MP4, kịch bản JSON, hình ảnh và âm thanh trên ổ cứng!`
    );
    if (!ok) return;
    setDeletingId(job.job_id);
    try {
      await fetch(`${API_BASE}/api/jobs/${job.job_id}`, { method: "DELETE" });
      if (previewJob?.job_id === job.job_id) setPreviewJob(null);
      onRefresh();
    } finally {
      setDeletingId(null);
    }
  };

  const completedJobs = jobs.filter(
    (j) =>
      j.status === "completed" &&
      (query.trim() === "" ||
        j.topic.toLowerCase().includes(query.toLowerCase()) ||
        j.job_id.toLowerCase().includes(query.toLowerCase()))
  );

  const handleDuplicate = async (jobId: string) => {
    setDuplicatingId(jobId);
    try {
      const res = await fetch(`${API_BASE}/api/jobs/${jobId}/duplicate`, {
        method: "POST",
      });
      if (res.ok) {
        const data = await res.json();
        onDuplicateSuccess(data.job);
      }
    } finally {
      setDuplicatingId(null);
    }
  };

  return (
    <div className="h-full overflow-y-auto p-6 bg-[#0B0F1A] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-extrabold text-white flex items-center gap-2">
            <Archive className="w-5 h-5 text-emerald-400" />
            Kho Dự Án & Thư Viện Media (Project Vault)
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Lưu trữ toàn bộ video MP4 hoàn chỉnh, kịch bản JSON, ảnh nền 2D & phụ đề song ngữ. Hỗ trợ nhân bản nhanh làm tập tiếp theo.
          </p>
        </div>

        <div className="relative w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm theo chủ đề hoặc mã..."
            className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
          />
        </div>
      </div>

      {completedJobs.length === 0 ? (
        <div className="p-16 text-center rounded-2xl bg-[#0F1524] border border-slate-800 text-slate-400 text-sm">
          Kho dự án chưa có video hoàn chỉnh nào. Khi 5 AI Agent xuất xưởng xong, video MP4 & tài nguyên sẽ tự động lưu tại đây!
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {completedJobs.map((job) => {
            const coverBg = job.scenes.find((s) => s.background_url)?.background_url;
            const coverChar = job.scenes.find((s) => s.character_url)?.character_url;
            const durSec = job.final_duration ?? job.target_duration;

            return (
              <div
                key={job.job_id}
                className="rounded-2xl bg-[#0F1524] border border-slate-800 hover:border-slate-600 transition overflow-hidden flex flex-col"
              >
                <div className="p-4 flex gap-3.5">
                  {/* 9:16 Thumbnail */}
                  <div
                    onClick={() => setPreviewJob(job)}
                    className="relative w-20 aspect-[9/16] rounded-xl overflow-hidden bg-slate-950 border border-slate-700 shrink-0 cursor-pointer group"
                  >
                    {coverBg && (
                      <img
                        src={`${API_BASE}${coverBg}`}
                        alt={job.topic}
                        className="w-full h-full object-cover group-hover:scale-105 transition"
                      />
                    )}
                    {coverChar && (
                      <img
                        src={`${API_BASE}${coverChar}`}
                        alt="Character"
                        className="absolute bottom-1 left-1/2 -translate-x-1/2 h-16 object-contain"
                      />
                    )}
                    <div className="absolute inset-0 bg-slate-950/35 flex items-center justify-center opacity-0 group-hover:opacity-100 transition">
                      <Play className="w-6 h-6 text-white fill-white" />
                    </div>
                  </div>

                  {/* Metadata */}
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-1 text-[10px] font-mono">
                        <span className="text-amber-300 font-bold">
                          {job.job_id}
                        </span>
                        <span className="text-emerald-300">
                          {Math.floor(durSec / 60)}:
                          {Math.round(durSec % 60)
                            .toString()
                            .padStart(2, "0")}
                        </span>
                      </div>
                      <h3 className="text-xs font-bold text-white line-clamp-2 mt-1">
                        {job.topic}
                      </h3>
                      <div className="flex flex-wrap gap-1 mt-2">
                        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                          {job.style}
                        </span>
                        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-sky-300">
                          {job.scenes.length} cảnh
                        </span>
                        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-emerald-300">
                          {String(job.video_specs?.size_mb ?? "--")} MB
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 pt-2">
                      <button
                        type="button"
                        onClick={() => setPreviewJob(job)}
                        className="px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-slate-950" />
                        Xem
                      </button>
                      <a
                        href={`${API_BASE}/api/jobs/${job.job_id}/download`}
                        download
                        className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-[10px] font-bold flex items-center gap-1"
                      >
                        <Download className="w-3 h-3" />
                        MP4
                      </a>
                      <a
                        href={`${API_BASE}/api/jobs/${job.job_id}/script.json`}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                        title="Xem/Tải Kịch bản JSON"
                      >
                        <FileJson className="w-3 h-3" />
                      </a>
                      {job.subtitle_url && (
                        <a
                          href={`${API_BASE}${job.subtitle_url}`}
                          download
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                          title="Tải Phụ đề SRT"
                        >
                          <Subtitles className="w-3 h-3" />
                        </a>
                      )}
                      <button
                        type="button"
                        disabled={duplicatingId === job.job_id}
                        onClick={() => handleDuplicate(job.job_id)}
                        className="ml-auto px-2 py-1 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300 text-[10px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        title="Nhân bản làm tập tiếp theo"
                      >
                        <Copy className="w-3 h-3" />
                        Tập tiếp
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === job.job_id}
                        onClick={() => handleDeleteVaultJob(job)}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-600 text-slate-400 hover:text-white transition cursor-pointer disabled:opacity-50"
                        title="Xóa dự án & dọn ổ cứng"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Video Player & Publishing Kit Modal */}
      {previewJob && (
        <div
          onClick={() => setPreviewJob(null)}
          className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#0F1524] border border-slate-700 rounded-2xl p-5 max-w-3xl w-full space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <div className="min-w-0">
                <div className="text-[10px] font-mono text-amber-300 font-bold">
                  {previewJob.job_id}
                </div>
                <div className="text-sm font-bold text-white truncate">
                  {previewJob.topic}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewJob(null)}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
              <div className="md:col-span-5 flex flex-col items-center gap-2">
                <div className="w-[240px] aspect-[9/16] rounded-xl overflow-hidden bg-black border border-slate-800">
                  {previewJob.video_url && (
                    <video
                      src={`${API_BASE}${previewJob.video_url}`}
                      controls
                      autoPlay
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
                {previewJob.preview_mobile_url && (
                  <a
                    href={`${API_BASE}${previewJob.preview_mobile_url}`}
                    download
                    className="text-[11px] text-sky-300 hover:underline flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Tải bản Mobile 480p ({String(previewJob.video_specs?.mobile_preview_mb ?? "--")} MB)
                  </a>
                )}
              </div>

              {/* Publishing Kit */}
              <div className="md:col-span-7 space-y-3 text-xs">
                <div className="font-bold text-amber-300 uppercase">
                  Publishing Kit (SEO + Thumbnail PNG)
                </div>
                {previewJob.publishing_kit?.titles ? (
                  <>
                    <div className="space-y-1.5">
                      {previewJob.publishing_kit.titles.map((t, i) => (
                        <div
                          key={i}
                          className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-100"
                        >
                          {i + 1}. {t}
                        </div>
                      ))}
                    </div>
                    {previewJob.publishing_kit.seo_description && (
                      <pre className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px] text-slate-300 whitespace-pre-wrap max-h-40 overflow-y-auto font-sans">
                        {previewJob.publishing_kit.seo_description}
                      </pre>
                    )}
                    <div className="flex flex-wrap gap-1.5">
                      {(previewJob.publishing_kit.hashtags || []).map((h, i) => (
                        <span
                          key={i}
                          className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 font-mono text-[10px]"
                        >
                          {h}
                        </span>
                      ))}
                    </div>
                    {previewJob.publishing_kit.thumbnail_url && (
                      <a
                        href={`${API_BASE}${previewJob.publishing_kit.thumbnail_url}`}
                        download
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 font-bold text-xs"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Tải ảnh Thumbnail PNG
                      </a>
                    )}
                  </>
                ) : (
                  <p className="text-slate-400">
                    Publishing Kit sẽ tự động xuất cho các video mới từ phiên bản v3.0.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
