"use client";

import React, { useMemo, useState } from "react";
import { Banknote, Building2, Check, Sparkles, UserCheck, Users, Wallet, X, Zap } from "lucide-react";
import { CampusZoneId, STAFF_ROSTER, StaffMemberConfig } from "./studio3d/studioLayout";
import { StaffMoraleMap } from "./studio3d/AgentStations";

export interface PayrollDispatchPayload {
  staffIds: string[];
  totalCost: number;
  label: string;
}

interface PayrollModalProps {
  open: boolean;
  budgetVnd: number;
  moraleMap: StaffMoraleMap;
  onClose: () => void;
  onDispatchPayroll: (payload: PayrollDispatchPayload) => void;
}

type ScopeMode = "all" | "department" | "individual";

const DEPARTMENTS: { id: CampusZoneId; label: string; color: string }[] = [
  { id: "content_script", label: "Phòng Nội Dung", color: "border-amber-400/50 text-amber-300" },
  { id: "art_visual", label: "Phòng Mỹ Thuật", color: "border-pink-400/50 text-pink-300" },
  { id: "audio_voice", label: "Phòng Âm Thanh", color: "border-sky-400/50 text-sky-300" },
  { id: "post_production", label: "Phòng Dựng Phim", color: "border-purple-400/50 text-purple-300" },
];

const BONUS_TIERS = [
  { id: "standard", label: "Lương chuẩn", perStaff: 5_000_000 },
  { id: "hot", label: "Thưởng nóng", perStaff: 10_000_000 },
  { id: "mega", label: "Thưởng Dự Án", perStaff: 20_000_000 },
];

const formatVnd = (n: number) => `${n.toLocaleString("vi-VN")} ₫`;

export default function PayrollModal({
  open,
  budgetVnd,
  moraleMap,
  onClose,
  onDispatchPayroll,
}: PayrollModalProps) {
  const [scope, setScope] = useState<ScopeMode>("all");
  const [selectedDept, setSelectedDept] = useState<CampusZoneId>("content_script");
  const [selectedStaffIds, setSelectedStaffIds] = useState<string[]>([]);
  const [tierId, setTierId] = useState<string>("standard");

  const nonExecStaff = useMemo(() => STAFF_ROSTER.filter((s) => !s.isExecutive), []);
  const tier = BONUS_TIERS.find((t) => t.id === tierId) || BONUS_TIERS[0];

  const recipients: StaffMemberConfig[] = useMemo(() => {
    if (scope === "all") return nonExecStaff;
    if (scope === "department") return nonExecStaff.filter((s) => s.zone === selectedDept);
    return nonExecStaff.filter((s) => selectedStaffIds.includes(s.id));
  }, [scope, selectedDept, selectedStaffIds, nonExecStaff]);

  const totalCost = recipients.length * tier.perStaff;
  const canAfford = recipients.length > 0 && budgetVnd >= totalCost;
  const now = Date.now();

  if (!open) return null;

  const toggleStaff = (id: string) => {
    setSelectedStaffIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handlePay = () => {
    if (!canAfford) return;
    const label =
      scope === "all"
        ? "Toàn bộ công ty"
        : scope === "department"
        ? DEPARTMENTS.find((d) => d.id === selectedDept)?.label || "Phòng ban"
        : `${recipients.length} nhân sự xuất sắc`;
    onDispatchPayroll({
      staffIds: recipients.map((r) => r.id),
      totalCost,
      label,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-[#0D1322] border border-emerald-500/40 shadow-2xl shadow-emerald-950/50 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-emerald-950/80 via-slate-900 to-amber-950/50 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-400 text-slate-950 flex items-center justify-center shadow-lg shadow-emerald-500/30">
              <Banknote className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-white">
                Hệ Thống Phát Lương & Thưởng — GĐ Thân Thành Đạt
              </h2>
              <p className="text-[11px] text-emerald-300/90">
                Kích hoạt hoạt ảnh nâng cọc tiền Pixel + buff Hưng phấn (+50% tốc độ)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Company Treasury */}
          <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-slate-900/90 border border-slate-800">
            <div className="flex items-center gap-2.5">
              <Wallet className="w-4 h-4 text-amber-400" />
              <span className="text-xs font-semibold text-slate-300">
                Ngân sách / Quỹ công ty hiện tại
              </span>
            </div>
            <span className="text-base font-mono font-extrabold text-emerald-400">
              {formatVnd(budgetVnd)}
            </span>
          </div>

          {/* Target Scope Tabs */}
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: "all", label: "Toàn công ty", icon: Users },
              { id: "department", label: "Theo phòng ban", icon: Building2 },
              { id: "individual", label: "Cá nhân xuất sắc", icon: UserCheck },
            ].map((item) => {
              const Icon = item.icon;
              const active = scope === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setScope(item.id as ScopeMode)}
                  className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition cursor-pointer ${
                    active
                      ? "bg-emerald-500/20 text-emerald-300 border-emerald-400/70"
                      : "bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Department Picker */}
          {scope === "department" && (
            <div className="grid grid-cols-2 gap-2">
              {DEPARTMENTS.map((dept) => {
                const count = nonExecStaff.filter((s) => s.zone === dept.id).length;
                const active = selectedDept === dept.id;
                return (
                  <button
                    key={dept.id}
                    type="button"
                    onClick={() => setSelectedDept(dept.id)}
                    className={`px-3 py-2.5 rounded-xl border text-left transition cursor-pointer ${
                      active
                        ? `bg-slate-800/90 ${dept.color}`
                        : "bg-slate-900/70 border-slate-800 text-slate-400 hover:border-slate-700"
                    }`}
                  >
                    <div className="text-xs font-bold">{dept.label}</div>
                    <div className="text-[10px] opacity-80 mt-0.5">{count} nhân sự</div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Individual Staff Picker */}
          {scope === "individual" && (
            <div className="grid grid-cols-2 gap-1.5 max-h-44 overflow-y-auto pr-1">
              {nonExecStaff.map((s) => {
                const checked = selectedStaffIds.includes(s.id);
                const inspired = Boolean(moraleMap[s.id] && moraleMap[s.id].inspiredUntil > now);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggleStaff(s.id)}
                    className={`px-2.5 py-2 rounded-lg border text-left flex items-center justify-between gap-2 transition cursor-pointer ${
                      checked
                        ? "bg-emerald-500/15 border-emerald-400/70 text-white"
                        : "bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-700"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold truncate">
                        {inspired ? `✨ ${s.name}` : s.name}
                      </div>
                      <div className="text-[10px] text-slate-400 truncate">{s.skillBadge}</div>
                    </div>
                    {checked && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}

          {/* Bonus Tier */}
          <div className="grid grid-cols-3 gap-2">
            {BONUS_TIERS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTierId(t.id)}
                className={`py-2 px-2.5 rounded-xl border text-center transition cursor-pointer ${
                  tierId === t.id
                    ? "bg-amber-400/15 border-amber-400/70 text-amber-300"
                    : "bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200"
                }`}
              >
                <div className="text-[11px] font-bold">{t.label}</div>
                <div className="text-[10px] font-mono mt-0.5">{formatVnd(t.perStaff)}/người</div>
              </button>
            ))}
          </div>

          {/* Impact Preview */}
          <div className="p-3 rounded-xl bg-emerald-950/35 border border-emerald-500/30 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-3 text-emerald-200 font-semibold">
              <span className="flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" /> -100% Stress
              </span>
              <span className="flex items-center gap-1">
                <Zap className="w-3.5 h-3.5 text-emerald-300" /> 100% Năng lượng
              </span>
              <span>🚀 Hưng phấn +50%</span>
            </div>
            <div className="font-mono font-bold text-amber-300">
              Tổng chi: {formatVnd(totalCost)} ({recipients.length} người)
            </div>
          </div>

          {/* Action Button */}
          <button
            type="button"
            disabled={!canAfford}
            onClick={handlePay}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-amber-400 hover:from-emerald-400 hover:to-amber-300 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-extrabold text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 transition cursor-pointer"
          >
            <Banknote className="w-4 h-4" />
            {recipients.length === 0
              ? "Chọn ít nhất 1 nhân sự để phát thưởng"
              : budgetVnd < totalCost
              ? "Không đủ ngân sách quỹ công ty"
              : `Phát Lương / Thưởng Ngay (${formatVnd(totalCost)})`}
          </button>
        </div>
      </div>
    </div>
  );
}
