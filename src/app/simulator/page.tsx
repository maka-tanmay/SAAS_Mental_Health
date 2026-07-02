"use client";

import { useMemo, useState } from "react";
import { useApp } from "@/lib/store/AppContext";
import { getScopedClinicians } from "@/lib/store/scope";
import { computeKpis } from "@/lib/data/kpi";
import { fmtCurrency, fmtNum, fmtPct } from "@/lib/format";
import { SectionCard } from "@/components/Kpi";
import type { PracticeSettings } from "@/lib/data/types";

const METRICS = [
  { key: "completedSessions", label: "Completed Sessions", fmt: (v: number) => fmtNum(v) },
  { key: "utilizationRate", label: "Utilization Rate", fmt: (v: number) => fmtPct(v) },
  { key: "clientRetentionRate", label: "Client Retention Rate", fmt: (v: number) => fmtPct(v) },
  { key: "clientChurnRate", label: "Client Churn Rate", fmt: (v: number) => fmtPct(v) },
  { key: "cancellationRate", label: "Cancellation Rate", fmt: (v: number) => fmtPct(v) },
  { key: "sessionRevenue", label: "Session Revenue", fmt: (v: number) => fmtCurrency(v) },
  { key: "overdueNotesCount", label: "Overdue Notes", fmt: (v: number) => fmtNum(v) },
] as const;

export default function SimulatorPage() {
  const { dataset, settings, identity, dateRange, updateWeeklyGoal, updateRetentionSettings, updateNotesDeadline } = useApp();

  const scoped = useMemo(() => getScopedClinicians(dataset, identity), [dataset, identity]);
  const clinicianIds = scoped.map((c) => c.id);

  const [goalDeltaPct, setGoalDeltaPct] = useState(0);
  const [retentionMode, setRetentionMode] = useState(settings.retentionMode);
  const [retentionSessionThreshold, setRetentionSessionThreshold] = useState(settings.retentionSessionThreshold);
  const [retentionDayThreshold, setRetentionDayThreshold] = useState(settings.retentionDayThreshold);
  const [notesDeadlineDays, setNotesDeadlineDays] = useState(settings.notesDeadlineDays);
  const [applied, setApplied] = useState<string | null>(null);

  const draftSettings: PracticeSettings = useMemo(() => {
    const adjustedGoals: Record<string, number> = { ...settings.weeklyGoals };
    for (const c of scoped) {
      const base = settings.weeklyGoals[c.id] ?? c.weeklyGoal;
      adjustedGoals[c.id] = Math.max(1, Math.round(base * (1 + goalDeltaPct / 100)));
    }
    return {
      ...settings,
      weeklyGoals: adjustedGoals,
      retentionMode,
      retentionSessionThreshold,
      retentionDayThreshold,
      notesDeadlineDays,
    };
  }, [settings, scoped, goalDeltaPct, retentionMode, retentionSessionThreshold, retentionDayThreshold, notesDeadlineDays]);

  const current = useMemo(() => computeKpis(dataset, settings, { clinicianIds, ...dateRange }), [dataset, settings, clinicianIds, dateRange]);
  const simulated = useMemo(
    () => computeKpis(dataset, draftSettings, { clinicianIds, ...dateRange }),
    [dataset, draftSettings, clinicianIds, dateRange],
  );

  const isDirty =
    goalDeltaPct !== 0 ||
    retentionMode !== settings.retentionMode ||
    retentionSessionThreshold !== settings.retentionSessionThreshold ||
    retentionDayThreshold !== settings.retentionDayThreshold ||
    notesDeadlineDays !== settings.notesDeadlineDays;

  function apply() {
    for (const c of scoped) {
      const base = settings.weeklyGoals[c.id] ?? c.weeklyGoal;
      updateWeeklyGoal(c.id, Math.max(1, Math.round(base * (1 + goalDeltaPct / 100))));
    }
    updateRetentionSettings(retentionMode, retentionSessionThreshold, retentionDayThreshold);
    updateNotesDeadline(notesDeadlineDays);
    setGoalDeltaPct(0);
    setApplied(`Applied to ${scoped.length} clinician(s) and practice settings.`);
  }

  function discard() {
    setGoalDeltaPct(0);
    setRetentionMode(settings.retentionMode);
    setRetentionSessionThreshold(settings.retentionSessionThreshold);
    setRetentionDayThreshold(settings.retentionDayThreshold);
    setNotesDeadlineDays(settings.notesDeadlineDays);
    setApplied(null);
  }

  return (
    <div className="max-w-5xl space-y-5">
      <div>
        <h1 className="text-lg font-semibold text-slate-900">What-If Simulator</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Adjust goals and thresholds and see every downstream metric recompute before committing anything.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <SectionCard title="Draft changes">
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                Weekly goal adjustment (all clinicians): {goalDeltaPct > 0 ? "+" : ""}
                {goalDeltaPct}%
              </label>
              <input
                type="range"
                min={-40}
                max={40}
                value={goalDeltaPct}
                onChange={(e) => setGoalDeltaPct(Number(e.target.value))}
                className="w-full"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">Retention mode</label>
              <select
                value={retentionMode}
                onChange={(e) => setRetentionMode(e.target.value as "sessions" | "days")}
                className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm"
              >
                <option value="sessions">By session count</option>
                <option value="days">By days since intake</option>
              </select>
            </div>
            {retentionMode === "sessions" ? (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">Still active at session #: {retentionSessionThreshold}</label>
                <input
                  type="range"
                  min={2}
                  max={20}
                  value={retentionSessionThreshold}
                  onChange={(e) => setRetentionSessionThreshold(Number(e.target.value))}
                  className="w-full"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">Still active after (days): {retentionDayThreshold}</label>
                <input
                  type="range"
                  min={30}
                  max={180}
                  step={10}
                  value={retentionDayThreshold}
                  onChange={(e) => setRetentionDayThreshold(Number(e.target.value))}
                  className="w-full"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">Notes deadline (days): {notesDeadlineDays}</label>
              <input
                type="range"
                min={1}
                max={30}
                value={notesDeadlineDays}
                onChange={(e) => setNotesDeadlineDays(Number(e.target.value))}
                className="w-full"
              />
            </div>
          </div>

          <div className="flex items-center gap-3 mt-5">
            <button
              onClick={apply}
              disabled={!isDirty}
              className="rounded-md bg-teal-700 text-white text-sm font-medium px-4 py-2 hover:bg-teal-800 disabled:opacity-50"
            >
              Apply changes
            </button>
            <button onClick={discard} disabled={!isDirty} className="text-sm text-slate-500 disabled:opacity-50">
              Discard
            </button>
          </div>
          {applied && <p className="text-xs text-emerald-700 mt-2">{applied}</p>}
        </SectionCard>

        <SectionCard title={`Current period: ${dateRange.startDate} to ${dateRange.endDate}`}>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-slate-400 border-b border-slate-100">
                <th className="py-1.5">Metric</th>
                <th className="py-1.5 text-right">Current</th>
                <th className="py-1.5 text-right">Simulated</th>
              </tr>
            </thead>
            <tbody>
              {METRICS.map((m) => {
                const curVal = current[m.key] as number;
                const simVal = simulated[m.key] as number;
                const changed = Math.abs(curVal - simVal) > 0.0001;
                return (
                  <tr key={m.key} className="border-b border-slate-50 last:border-0">
                    <td className="py-1.5 text-slate-600">{m.label}</td>
                    <td className="py-1.5 text-right tabular-nums text-slate-500">{m.fmt(curVal)}</td>
                    <td className={`py-1.5 text-right tabular-nums font-medium ${changed ? "text-teal-700" : "text-slate-500"}`}>
                      {m.fmt(simVal)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </SectionCard>
      </div>
    </div>
  );
}
