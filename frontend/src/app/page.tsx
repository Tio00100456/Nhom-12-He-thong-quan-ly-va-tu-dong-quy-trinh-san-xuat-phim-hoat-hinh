"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import ExecutiveNavBar from "@/components/ExecutiveNavBar";
import ControlPanel from "@/components/ControlPanel";
import VirtualStudioCanvas from "@/components/VirtualStudioCanvas";
import PreviewPanel from "@/components/PreviewPanel";
import AgentInspectorModal from "@/components/AgentInspectorModal";
import PayrollModal, { PayrollDispatchPayload } from "@/components/PayrollModal";
import type { StaffMoraleMap } from "@/components/studio3d/AgentStations";
import { soundEngine } from "@/lib/soundEngine";
import OverviewTab from "@/components/tabs/OverviewTab";
import TaskQueueTab from "@/components/tabs/TaskQueueTab";
import ApprovalGateTab from "@/components/tabs/ApprovalGateTab";
import ProjectVaultTab from "@/components/tabs/ProjectVaultTab";
import SettingsZaloTab from "@/components/tabs/SettingsZaloTab";
import {
  CampusEnvironmentState,
  detectRealtimeEnvironment,
} from "@/components/studio3d/studioLayout";
import {
  API_BASE,
  AgentId,
  AgentRuntimeState,
  CharacterProfile,
  ExecutiveTabId,
  HealthInfo,
  JobSummary,
  OverviewData,
  ProductionRequest,
  SceneSpec,
} from "@/types/studio";

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<ExecutiveTabId>("office");
  const [form, setForm] = useState<ProductionRequest>({
    topic: "Tiệm sửa đồng hồ chỉ nhận sửa những ký ức bị vỡ lúc 2 giờ sáng",
    style: "papercraft_3d",
    genre: "healing_philosophy",
    aspect_ratio: "9:16",
    target_duration: 120,
    simulation_mode: true,
    fps: 30,
    require_approval: false,
  });

  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [payrollOpen, setPayrollOpen] = useState(false);
  const [budgetVnd, setBudgetVnd] = useState<number>(3_000_000_000);
  const [companyBanner, setCompanyBanner] = useState<string | null>(null);
  const [moraleMap, setMoraleMap] = useState<StaffMoraleMap>({});
  const lastRenderedScenesRef = useRef<number>(0);
  const lastCompletedJobRef = useRef<string | null>(null);

  useEffect(() => {
    try {
      const migrated = window.localStorage.getItem("ai_anime_studio_budget_v3b_migrated");
      if (!migrated) {
        window.localStorage.setItem("ai_anime_studio_budget_vnd", "3000000000");
        window.localStorage.setItem("ai_anime_studio_budget_v3b_migrated", "1");
        setBudgetVnd(3_000_000_000);
      } else {
        const saved = window.localStorage.getItem("ai_anime_studio_budget_vnd");
        if (saved) {
          const parsed = Number(saved);
          if (!Number.isNaN(parsed) && parsed >= 0) setBudgetVnd(parsed);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const updateBudget = useCallback((updater: (prev: number) => number) => {
    setBudgetVnd((prev) => {
      const next = Math.max(0, updater(prev));
      try {
        window.localStorage.setItem("ai_anime_studio_budget_vnd", String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const handleDispatchPayroll = useCallback(
    ({ staffIds, totalCost }: PayrollDispatchPayload) => {
      const now = Date.now();
      const lines = [
        "Cảm ơn Sếp Đạt!",
        "Tuyệt vời quá!",
        "Lương về rồi!",
        "Cháy hết mình dự án tới!",
      ];
      updateBudget((prev) => prev - totalCost);
      setMoraleMap((prev) => {
        const next: StaffMoraleMap = { ...prev };
        staffIds.forEach((id, idx) => {
          next[id] = {
            celebrateUntil: now + 8500,
            inspiredUntil: now + 10 * 60 * 1000,
            paydayLine: lines[idx % lines.length],
          };
        });
        return next;
      });
      soundEngine.play("payday_cha_ching", 1.0);
      setActiveTab("office");
    },
    [updateBudget]
  );
  const showCompanyToast = useCallback((msg: string) => {
    setCompanyBanner(msg);
    window.setTimeout(() => {
      setCompanyBanner((cur) => (cur === msg ? null : cur));
    }, 4500);
  }, []);

  const handleCompanyAction = useCallback(
    (action: "milk_tea" | "party" | "open_payroll") => {
      if (action === "open_payroll") {
        setPayrollOpen(true);
        return;
      }

      const now = Date.now();
      const allStaffIds = [
        "ceo_dat",
        "vp_thanh",
        "content_lead",
        "content_hook",
        "content_sub",
        "art_lead",
        "art_char",
        "art_bg",
        "audio_voice",
        "audio_bgm",
        "post_comp",
        "post_render",
        "post_qa",
      ];

      if (action === "milk_tea") {
        const cost = 5_000_000;
        if (budgetVnd < cost) {
          showCompanyToast("⚠️ Không đủ ngân sách khao trà sữa!");
          return;
        }
        updateBudget((prev) => prev - cost);
        const lines = [
          "Trà sữa Sếp Đạt khao!",
          "Pizza nóng hổi quá!",
          "Nạp 100% năng lượng!",
          "Cảm ơn Sếp nhiều ạ!",
        ];
        setMoraleMap(() => {
          const next: StaffMoraleMap = {};
          allStaffIds.forEach((id, i) => {
            next[id] = {
              celebrateUntil: now + 9000,
              inspiredUntil: now + 12 * 60 * 1000,
              paydayLine: lines[i % lines.length],
            };
          });
          return next;
        });
        soundEngine.play("payday_cha_ching", 0.9);
        showCompanyToast("🧋 Đã khao Trà sữa & Pizza toàn công ty (-5.000.000 ₫) • 13/13 nhân sự +100% tinh thần!");
        return;
      }

      if (action === "party") {
        const cost = 20_000_000;
        if (budgetVnd < cost) {
          showCompanyToast("⚠️ Cần 20.000.000 ₫ để mở tiệc ăn mừng!");
          return;
        }
        updateBudget((prev) => prev - cost);
        const lines = [
          "Chúc mừng AI Anime Studio!",
          "Quá đỉnh Sếp Đạt ơi!",
          "Mưa thưởng & pháo hoa!",
          "Cháy hết mình năm nay!",
        ];
        setMoraleMap(() => {
          const next: StaffMoraleMap = {};
          allStaffIds.forEach((id, i) => {
            next[id] = {
              celebrateUntil: now + 10000,
              inspiredUntil: now + 15 * 60 * 1000,
              paydayLine: lines[i % lines.length],
            };
          });
          return next;
        });
        soundEngine.play("payday_cha_ching", 1.0);
        showCompanyToast("🎆 Đã mở Tiệc Ăn Mừng & Mưa Tiền toàn công ty (-20.000.000 ₫)!");
      }
    },
    [budgetVnd, updateBudget, showCompanyToast]
  );

  const [job, setJob] = useState<JobSummary | null>(null);
  const [selectedAgent, setSelectedAgent] = useState<AgentId | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [campusEnv, setCampusEnv] = useState<CampusEnvironmentState>(() =>
    detectRealtimeEnvironment()
  );

  const esRef = useRef<EventSource | null>(null);

  const refreshOverview = useCallback(async () => {
    try {
      const [hRes, oRes] = await Promise.all([
        fetch(`${API_BASE}/api/health`),
        fetch(`${API_BASE}/api/overview`),
      ]);
      if (hRes.ok) setHealth(await hRes.json());
      if (oRes.ok) setOverview(await oRes.json());
    } catch {
      // Backend starting or offline
    }
  }, []);

  useEffect(() => {
    refreshOverview();
    const timer = setInterval(refreshOverview, 5000);
    return () => clearInterval(timer);
  }, [refreshOverview]);

  useEffect(() => {
    return () => {
      esRef.current?.close();
    };
  }, []);

  const connectSSE = useCallback(
    (jobId: string) => {
      if (esRef.current) {
        esRef.current.close();
      }
      const es = new EventSource(`${API_BASE}/api/jobs/${jobId}/events`);
      esRef.current = es;

      es.addEventListener("snapshot", (ev) => {
        const parsed = JSON.parse((ev as MessageEvent).data);
        if (parsed.payload?.job) setJob(parsed.payload.job);
      });

      es.addEventListener("job_updated", (ev) => {
        const parsed = JSON.parse((ev as MessageEvent).data);
        if (parsed.payload?.job) setJob(parsed.payload.job);
        refreshOverview();
      });

      es.addEventListener("agent_update", (ev) => {
        const parsed = JSON.parse((ev as MessageEvent).data);
        const updatedAgent: AgentRuntimeState = parsed.payload.agent;
        setJob((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            status: parsed.payload.job_status || prev.status,
            active_agent: parsed.payload.active_agent,
            overall_progress: parsed.payload.overall_progress,
            agents: {
              ...prev.agents,
              [updatedAgent.agent_id]: updatedAgent,
            },
          };
        });
      });

      es.addEventListener("handoff", (ev) => {
        const parsed = JSON.parse((ev as MessageEvent).data);
        const { from, to, label, from_agent_state } = parsed.payload;
        setJob((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            handoff: { from, to, label },
            agents: {
              ...prev.agents,
              [from]: from_agent_state ?? prev.agents[from as AgentId],
            },
          };
        });
        setTimeout(() => {
          setJob((prev) => (prev ? { ...prev, handoff: null } : prev));
        }, 700);
      });

      es.addEventListener("characters_ready", (ev) => {
        const parsed = JSON.parse((ev as MessageEvent).data);
        const chars: CharacterProfile[] = parsed.payload.characters;
        setJob((prev) => (prev ? { ...prev, characters: chars } : prev));
      });

      es.addEventListener("scenes_batch", (ev) => {
        const parsed = JSON.parse((ev as MessageEvent).data);
        const scenes: SceneSpec[] = parsed.payload.scenes;
        setJob((prev) => (prev ? { ...prev, scenes } : prev));
      });

      es.addEventListener("job_completed", (ev) => {
        const parsed = JSON.parse((ev as MessageEvent).data);
        if (parsed.payload?.job) setJob(parsed.payload.job);
        refreshOverview();
        es.close();
      });

      es.addEventListener("job_failed", (ev) => {
        const parsed = JSON.parse((ev as MessageEvent).data);
        if (parsed.payload?.job) setJob(parsed.payload.job);
        setErrorBanner(parsed.payload?.error || "Pipeline gặp sự cố khi xuất video.");
        refreshOverview();
        es.close();
      });
    },
    [refreshOverview]
  );

  const handleStart = async () => {
    setErrorBanner(null);
    try {
      const res = await fetch(`${API_BASE}/api/jobs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || `HTTP ${res.status}`);
      }
      const data = await res.json();
      setJob(data.job);
      connectSSE(data.job_id);
      refreshOverview();
    } catch (err) {
      setErrorBanner(
        `Không thể kết nối Backend (${API_BASE}). (${
          err instanceof Error ? err.message : String(err)
        })`
      );
    }
  };

  const handleSelectJobInOffice = async (jobId: string) => {
    try {
      const res = await fetch(`${API_BASE}/api/jobs/${jobId}`);
      if (res.ok) {
        const data = await res.json();
        setJob(data.job);
        connectSSE(jobId);
        setActiveTab("office");
      }
    } catch {
      // ignore
    }
  };

  const isRunning =
    job?.status === "running" ||
    job?.status === "queued" ||
    job?.status === "paused";

  // Trigger cheerful task_ding SFX when scenes finish rendering or a video completes (+25M revenue!)
  useEffect(() => {
    if (!job) return;
    const rendered = job.scenes.filter((s) => s.clip_rendered).length;
    if (rendered > lastRenderedScenesRef.current) {
      soundEngine.play("task_ding", 0.75);
    }
    lastRenderedScenesRef.current = rendered;

    if (job.status === "completed" && lastCompletedJobRef.current !== job.job_id) {
      lastCompletedJobRef.current = job.job_id;
      soundEngine.play("task_ding", 1.0);
      updateBudget((prev) => prev + 25_000_000);
    }
  }, [job, updateBudget]);

  const allJobs = overview?.jobs ?? (job ? [job] : []);
  const runningCount = overview?.kpis?.running_jobs ?? 0;
  const approvalCount = overview?.kpis?.pending_approvals ?? 0;
  const vaultCount = overview?.kpis?.total_videos ?? 0;

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-[#0B0F1A]">
      {/* Top 6-Tab Executive Navigation Bar */}
      <ExecutiveNavBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        runningCount={runningCount}
        approvalCount={approvalCount}
        vaultCount={vaultCount}
        health={health}
        onVoiceJobCreated={(newJob) => {
          setJob(newJob);
          connectSSE(newJob.job_id);
          setActiveTab("office");
          refreshOverview();
        }}
        onVoiceEnvPatch={(patch) => {
          setCampusEnv((prev) => ({ ...prev, ...patch }));
          setActiveTab("office");
        }}
        onRefresh={refreshOverview}
        onOpenPayroll={() => setPayrollOpen(true)}
      />

      {errorBanner && (
        <div className="px-4 py-2 bg-rose-950/90 border-b border-rose-500/40 text-rose-200 text-xs flex items-center justify-between z-40">
          <span>{errorBanner}</span>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            className="text-rose-300 hover:text-white font-bold px-2 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Main Content Area Switched by Executive Tab */}
      <div className="flex-1 min-h-0 overflow-hidden">
        {activeTab === "overview" && (
          <OverviewTab
            overview={overview}
            onNavigate={setActiveTab}
            onSelectJobInOffice={handleSelectJobInOffice}
          />
        )}

        <div
          className={
            activeTab === "office"
              ? "h-full grid grid-cols-1 lg:grid-cols-[20%_55%_25%] min-h-0 overflow-hidden"
              : "hidden"
          }
        >
          <ControlPanel
            form={form}
            onChange={setForm}
            onStart={handleStart}
            onAutoPilotJobCreated={(newJob) => {
              setJob(newJob);
              connectSSE(newJob.job_id);
              refreshOverview();
            }}
            isRunning={isRunning}
            health={health}
          />

          <VirtualStudioCanvas
            job={job}
            selectedAgent={selectedAgent}
            env={campusEnv}
            moraleMap={moraleMap}
            budgetVnd={budgetVnd}
            companyBanner={companyBanner}
            onCompanyAction={handleCompanyAction}
            onChangeEnv={setCampusEnv}
            onSelectAgent={(id) => setSelectedAgent(id)}
          />

          <PreviewPanel job={job} />
        </div>

        {activeTab === "tasks" && (
          <TaskQueueTab
            jobs={allJobs}
            onRefresh={refreshOverview}
            onOpenInOffice={handleSelectJobInOffice}
          />
        )}

        {activeTab === "approvals" && (
          <ApprovalGateTab
            jobs={allJobs}
            onRefresh={refreshOverview}
            onOpenInOffice={handleSelectJobInOffice}
          />
        )}

        {activeTab === "vault" && (
          <ProjectVaultTab
            jobs={allJobs}
            onRefresh={refreshOverview}
            onDuplicateSuccess={(newJob) => {
              setJob(newJob);
              connectSSE(newJob.job_id);
              refreshOverview();
              setActiveTab("office");
            }}
          />
        )}

        {activeTab === "settings" && (
          <SettingsZaloTab
            onZaloJobCreated={() => {
              refreshOverview();
            }}
          />
        )}
      </div>

      {/* Agent Output Inspector Slide-over */}
      <AgentInspectorModal
        agentId={selectedAgent}
        job={job}
        onClose={() => setSelectedAgent(null)}
      />

      {/* Executive Payroll & Bonus Dispatch Modal */}
      <PayrollModal
        open={payrollOpen}
        budgetVnd={budgetVnd}
        moraleMap={moraleMap}
        onClose={() => setPayrollOpen(false)}
        onDispatchPayroll={handleDispatchPayroll}
      />
    </div>
  );
}
