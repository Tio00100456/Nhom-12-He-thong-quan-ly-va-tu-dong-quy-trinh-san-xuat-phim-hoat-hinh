"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  Loader2,
  Mic,
  MicOff,
  Send,
  Volume2,
  X,
} from "lucide-react";
import { API_BASE, JobSummary } from "@/types/studio";
import { CampusEnvironmentState } from "./studio3d/studioLayout";

interface VoiceCommandButtonProps {
  onJobCreated: (job: JobSummary) => void;
  onEnvironmentPatch: (patch: Partial<CampusEnvironmentState>) => void;
  onRefresh: () => void;
}

export default function VoiceCommandButton({
  onJobCreated,
  onEnvironmentPatch,
  onRefresh,
}: VoiceCommandButtonProps) {
  const [open, setOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [interimText, setInterimText] = useState("");
  const [bars, setBars] = useState<number[]>(Array(16).fill(8));
  const [micLevel, setMicLevel] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [replyText, setReplyText] = useState<string | null>(null);

  const recRef = useRef<unknown>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopAudioMeter = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setBars(Array(16).fill(8));
    setMicLevel(0);
  };

  const stopListening = () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (recRef.current as any)?.stop?.();
    recRef.current = null;
    setListening(false);
    stopAudioMeter();
  };

  useEffect(() => {
    return () => {
      stopListening();
    };
  }, []);

  const startAudioMeter = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const ctx = new AudioContext();
      audioCtxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      src.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        analyser.getByteFrequencyData(data);
        const nextBars: number[] = [];
        let sum = 0;
        for (let i = 0; i < 16; i++) {
          const v = data[i] || 0;
          sum += v;
          nextBars.push(Math.max(8, Math.min(100, Math.round((v / 255) * 100))));
        }
        setBars(nextBars);
        setMicLevel(Math.round(sum / 16));
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // Mic visualizer fallback if permission denied
    }
  };

  const startListening = () => {
    setReplyText(null);
    setInterimText("");

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const win = window as any;
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    startAudioMeter();

    if (!SpeechRec) {
      setListening(true);
      setReplyText(
        "Trình duyệt không hỗ trợ nhận diện tự động — bạn có thể nhập trực tiếp câu lệnh vào ô bên dưới!"
      );
      return;
    }

    const rec = new SpeechRec();
    rec.lang = "vi-VN";
    rec.continuous = true;
    rec.interimResults = true;
    recRef.current = rec;

    rec.onstart = () => setListening(true);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onresult = (event: any) => {
      let finalChunk = "";
      let interimChunk = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const chunk = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalChunk += chunk + " ";
        } else {
          interimChunk += chunk;
        }
      }
      if (finalChunk.trim()) {
        setTranscript((prev) => (prev ? `${prev.trim()} ${finalChunk.trim()}` : finalChunk.trim()));
      }
      setInterimText(interimChunk);
    };
    rec.onerror = () => {
      setListening(false);
    };
    rec.onend = () => {
      setListening(false);
    };
    rec.start();
  };

  const handleOpenPanel = () => {
    if (open) {
      stopListening();
      setOpen(false);
    } else {
      setOpen(true);
      setTranscript("");
      setInterimText("");
      setReplyText(null);
      startListening();
    }
  };

  const speakVietnamese = (text: string) => {
    try {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = "vi-VN";
        utter.rate = 1.05;
        window.speechSynthesis.speak(utter);
      }
    } catch {
      // ignore
    }
  };

  const handleConfirmCommand = async () => {
    const finalText = `${transcript} ${interimText}`.trim();
    if (!finalText || submitting) return;
    stopListening();
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/api/voice/command`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript: finalText }),
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data.speech_reply) {
        setReplyText(data.speech_reply);
        speakVietnamese(data.speech_reply);
      }
      if (data.job) onJobCreated(data.job);
      if (data.ui_action) {
        onEnvironmentPatch({ ...data.ui_action, autoRealtime: false });
      }
      onRefresh();
    } finally {
      setSubmitting(false);
    }
  };

  const liveDisplay = `${transcript}${interimText ? (transcript ? " " : "") + interimText : ""}`;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={handleOpenPanel}
        className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 border transition cursor-pointer ${
          listening
            ? "bg-rose-500 text-white border-rose-400 animate-pulse shadow-lg shadow-rose-500/30"
            : "bg-slate-900 hover:bg-amber-400 hover:text-slate-950 text-amber-300 border-amber-400/40"
        }`}
        title="Mở bảng giao việc bằng Giọng nói trực tiếp"
      >
        {listening ? <Mic className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
        <span className="hidden xl:inline">
          {listening ? "Đang thu âm..." : "Voice AI"}
        </span>
      </button>

      {/* Live Voice Monitor Pop-up Panel */}
      {open && (
        <div className="fixed top-14 right-4 z-50 w-[390px] max-w-[94vw] rounded-2xl bg-[#0F1629] border border-amber-400/60 shadow-2xl overflow-hidden">
          {/* Header */}
          <div className="px-4 py-3 bg-[#0A0E19] border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  listening
                    ? micLevel > 15
                      ? "bg-emerald-400 animate-ping"
                      : "bg-amber-400 animate-pulse"
                    : "bg-slate-600"
                }`}
              />
              <div>
                <div className="text-xs font-extrabold text-white">
                  Live Voice Monitor — Giao việc GĐ Thân Thành Đạt
                </div>
                <div className="text-[10px] text-slate-400">
                  {listening
                    ? micLevel > 15
                      ? "Đang nhận tín hiệu giọng nói rõ ràng!"
                      : "Micro đang bật — hãy nói tiếng Việt..."
                    : "Đã tạm dừng thu âm — kiểm tra & xác nhận lệnh"}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                stopListening();
                setOpen(false);
              }}
              className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="p-4 space-y-3.5">
            {/* Real-time Audio Level Equalizer Bars */}
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-[10px] font-mono">
                <span className="text-slate-400 flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5 text-amber-400" />
                  Tín hiệu Micro (Web Audio Analyser)
                </span>
                <span
                  className={`font-bold ${
                    micLevel > 15 ? "text-emerald-400" : "text-slate-500"
                  }`}
                >
                  {listening ? `${micLevel} dB` : "OFF"}
                </span>
              </div>
              <div className="h-10 flex items-end justify-between gap-1 px-1">
                {bars.map((h, i) => (
                  <div
                    key={i}
                    className="flex-1 rounded-t transition-all duration-75"
                    style={{
                      height: `${h}%`,
                      backgroundColor:
                        h > 65 ? "#F59E0B" : h > 25 ? "#10B981" : "#334155",
                    }}
                  />
                ))}
              </div>
            </div>

            {/* Live Speech-to-Text Editable Transcript */}
            <div>
              <div className="flex items-center justify-between text-[11px] mb-1">
                <span className="font-semibold text-slate-300">
                  Văn bản nhận diện trực tiếp (có thể sửa nhanh):
                </span>
                <button
                  type="button"
                  onClick={() => (listening ? stopListening() : startListening())}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 cursor-pointer ${
                    listening
                      ? "bg-rose-500/20 text-rose-300"
                      : "bg-emerald-500/20 text-emerald-300"
                  }`}
                >
                  {listening ? (
                    <>
                      <MicOff className="w-3 h-3" /> Dừng mic
                    </>
                  ) : (
                    <>
                      <Mic className="w-3 h-3" /> Nói tiếp
                    </>
                  )}
                </button>
              </div>
              <textarea
                rows={3}
                value={liveDisplay}
                onChange={(e) => {
                  setInterimText("");
                  setTranscript(e.target.value);
                }}
                placeholder='VD: "Làm cho anh một video 6 phút chủ đề bí ẩn đại dương" hoặc "Báo cáo tiến độ hôm nay"...'
                className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400 resize-none leading-relaxed"
              />
            </div>

            {replyText && (
              <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-xs text-emerald-200 flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{replyText}</span>
              </div>
            )}

            {/* Confirm Action Button */}
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setTranscript("");
                  setInterimText("");
                }}
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
              >
                Xóa chữ
              </button>
              <button
                type="button"
                disabled={!liveDisplay.trim() || submitting}
                onClick={handleConfirmCommand}
                className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 shadow-lg shadow-amber-500/20 transition cursor-pointer disabled:opacity-50"
              >
                {submitting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                Xác nhận giao việc
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
