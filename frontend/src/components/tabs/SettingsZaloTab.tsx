"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  BellRing,
  CheckCircle2,
  KeyRound,
  MessageCircle,
  Save,
  Send,
  Settings,
  Webhook,
} from "lucide-react";
import { API_BASE, StudioSettings, ZaloMessage } from "@/types/studio";

interface SettingsZaloTabProps {
  onZaloJobCreated: () => void;
}

const QUICK_COMMANDS = [
  "/taovideo Bí ẩn tam giác quỷ Bermuda | 5p",
  "/batch Bí mật đại dương | 3p ; Chuyến tàu vượt thời gian | 5p",
  "/baocao",
  "/duyet",
];

export default function SettingsZaloTab({
  onZaloJobCreated,
}: SettingsZaloTabProps) {
  const [settings, setSettings] = useState<StudioSettings>({
    zalo_oa_access_token: "",
    zalo_webhook_secret: "",
    zalo_admin_user_id: "",
    hf_token: "",
    gemini_api_key: "",
    openai_api_key: "",
    daily_report_time: "21:00",
    public_studio_url: "http://127.0.0.1:3000",
    auto_notify_zalo: true,
  });
  const [savedNotice, setSavedNotice] = useState(false);
  const [messages, setMessages] = useState<ZaloMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [sending, setSending] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch(`${API_BASE}/api/settings`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.settings) setSettings(d.settings);
      })
      .catch(() => {});

    fetch(`${API_BASE}/api/zalo/messages`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.messages) setMessages(d.messages);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSave = async () => {
    const res = await fetch(`${API_BASE}/api/settings`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    });
    if (res.ok) {
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    }
  };

  const sendSimCommand = async (textToSend?: string) => {
    const txt = (textToSend ?? chatInput).trim();
    if (!txt || sending) return;
    setSending(true);
    if (!textToSend) setChatInput("");
    try {
      const res = await fetch(`${API_BASE}/api/zalo/simulate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: txt }),
      });
      if (res.ok) {
        const data = await res.json();
        setMessages(data.messages || []);
        onZaloJobCreated();
      }
    } finally {
      setSending(false);
    }
  };

  const triggerTestDailyReport = async () => {
    const res = await fetch(`${API_BASE}/api/zalo/daily-report/test`, {
      method: "POST",
    });
    if (res.ok) {
      const data = await res.json();
      setMessages(data.messages || []);
    }
  };

  return (
    <div className="h-full overflow-y-auto p-6 bg-[#0B0F1A]">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 max-w-7xl mx-auto">
        {/* LEFT (7 cols): Settings & Zalo OA Webhook Guide */}
        <div className="xl:col-span-7 space-y-5">
          <div>
            <h1 className="text-lg font-extrabold text-white flex items-center gap-2">
              <Settings className="w-5 h-5 text-amber-400" />
              Cài Đặt Hệ Thống & Tích Hợp Zalo OA Bot
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Cấu hình API Keys, Zalo OA Webhook và khung giờ gửi Báo cáo cuối ngày tự động.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-[#0F1524] border border-slate-800 space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold text-sky-300 uppercase">
              <KeyRound className="w-4 h-4" />
              Thông số Zalo OA & API Keys
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  ZALO_OA_ACCESS_TOKEN
                </label>
                <input
                  type="password"
                  value={settings.zalo_oa_access_token}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      zalo_oa_access_token: e.target.value,
                    })
                  }
                  placeholder="Nhập OA Access Token..."
                  className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-white font-mono text-xs focus:outline-none focus:border-sky-400"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  ZALO_WEBHOOK_SECRET
                </label>
                <input
                  type="password"
                  value={settings.zalo_webhook_secret}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      zalo_webhook_secret: e.target.value,
                    })
                  }
                  placeholder="Secret xác thực Webhook..."
                  className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-white font-mono text-xs focus:outline-none focus:border-sky-400"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  ZALO_ADMIN_USER_ID
                </label>
                <input
                  type="text"
                  value={settings.zalo_admin_user_id}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      zalo_admin_user_id: e.target.value,
                    })
                  }
                  placeholder="VD: 1234567890123456"
                  className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-white font-mono text-xs focus:outline-none focus:border-sky-400"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  HF_TOKEN (Hugging Face Art API)
                </label>
                <input
                  type="password"
                  value={settings.hf_token}
                  onChange={(e) =>
                    setSettings({ ...settings, hf_token: e.target.value })
                  }
                  placeholder="hf_xxxxxxxx..."
                  className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-white font-mono text-xs focus:outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  Giờ gửi Báo cáo cuối ngày (Cron)
                </label>
                <input
                  type="time"
                  value={settings.daily_report_time}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      daily_report_time: e.target.value,
                    })
                  }
                  className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-white font-mono text-xs focus:outline-none focus:border-emerald-400"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  GEMINI_API_KEY (Tùy chọn)
                </label>
                <input
                  type="password"
                  value={settings.gemini_api_key}
                  onChange={(e) =>
                    setSettings({ ...settings, gemini_api_key: e.target.value })
                  }
                  placeholder="AIzaSy..."
                  className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-white font-mono text-xs focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleSave}
                className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
              >
                <Save className="w-4 h-4" />
                Lưu Cài đặt
              </button>

              <button
                type="button"
                onClick={triggerTestDailyReport}
                className="px-4 py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/40 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
              >
                <BellRing className="w-4 h-4" />
                Gửi thử Báo cáo {settings.daily_report_time}
              </button>

              {savedNotice && (
                <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" /> Đã lưu thành công!
                </span>
              )}
            </div>
          </div>

          {/* Concise Zalo OA Webhook Connection Guide */}
          <div className="p-5 rounded-2xl bg-[#0F1524] border border-slate-800 space-y-2.5 text-xs">
            <div className="flex items-center gap-2 font-bold text-amber-300 uppercase">
              <Webhook className="w-4 h-4" />
              Hướng dẫn nhanh kết nối Zalo OA Webhook thật
            </div>
            <ol className="list-decimal list-inside space-y-1.5 text-slate-300 leading-relaxed">
              <li>
                Mở tunnel HTTPS cho Backend cổng <code className="text-sky-300">8000</code> bằng lệnh:{" "}
                <code className="px-1.5 py-0.5 rounded bg-slate-950 text-amber-300 font-mono">
                  ngrok http 8000
                </code>
              </li>
              <li>
                Vào <strong>Zalo Developers Console → Ứng dụng → Webhook</strong>, dán URL:{" "}
                <code className="px-1.5 py-0.5 rounded bg-slate-950 text-emerald-300 font-mono">
                  https://&lt;your-domain&gt;/api/zalo/webhook
                </code>
              </li>
              <li>
                Bật sự kiện <code className="text-sky-300">user_send_text</code>, dán{" "}
                <code className="text-amber-300">OA Access Token</code> &amp;{" "}
                <code className="text-amber-300">Admin User ID</code> vào biểu mẫu trên rồi bấm <strong>Lưu Cài đặt</strong>.
              </li>
            </ol>
          </div>
        </div>

        {/* RIGHT (5 cols): Interactive Zalo Bot Simulator */}
        <div className="xl:col-span-5 flex flex-col rounded-2xl overflow-hidden border border-sky-500/40 bg-[#0F172A] shadow-2xl h-[620px]">
          {/* Zalo Blue Header */}
          <div className="px-4 py-3 bg-[#0068FF] text-white flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center font-extrabold text-xs">
                OA
              </div>
              <div>
                <div className="text-xs font-extrabold leading-tight">
                  AI Anime Studio Bot (Zalo Simulator)
                </div>
                <div className="text-[10px] text-sky-100">
                  Test lệnh thật ngay trên localhost
                </div>
              </div>
            </div>
            <MessageCircle className="w-5 h-5 opacity-90" />
          </div>

          {/* Chat Feed */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#E5EFFF]/5">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${
                  m.sender === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs whitespace-pre-wrap leading-relaxed shadow ${
                    m.sender === "user"
                      ? "bg-[#0068FF] text-white rounded-br-sm"
                      : "bg-slate-900 border border-slate-700 text-slate-100 rounded-bl-sm"
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>

          {/* Quick Command Chips */}
          <div className="px-3 py-2 bg-slate-950/80 border-t border-slate-800 flex flex-wrap gap-1.5">
            {QUICK_COMMANDS.map((cmd, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => sendSimCommand(cmd)}
                className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-[#0068FF] text-slate-200 hover:text-white text-[10px] font-mono transition cursor-pointer"
              >
                {cmd}
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendSimCommand();
            }}
            className="p-3 bg-slate-950 border-t border-slate-800 flex items-center gap-2"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Nhập /taovideo Chủ đề | 5p hoặc /baocao..."
              className="flex-1 rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
            />
            <button
              type="submit"
              disabled={sending || !chatInput.trim()}
              className="p-2.5 rounded-xl bg-[#0068FF] hover:bg-sky-500 text-white transition cursor-pointer disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
