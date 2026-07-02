"use client";

import { useMemo, useState } from "react";
import { useApp } from "@/lib/store/AppContext";
import { getScopedClinicians } from "@/lib/store/scope";
import { computeKpis } from "@/lib/data/kpi";
import { fmtCurrency, fmtDate, fmtNum, fmtPct } from "@/lib/format";
import { SectionCard } from "@/components/Kpi";

const ALL_METRICS = [
  { key: "completedSessions", label: "Completed Sessions", fmt: (v: number) => fmtNum(v) },
  { key: "avgWeeklySessions", label: "Average Weekly Sessions", fmt: (v: number) => fmtNum(v, 1) },
  { key: "utilizationRate", label: "Utilization Rate", fmt: (v: number) => fmtPct(v) },
  { key: "clientRetentionRate", label: "Client Retention Rate", fmt: (v: number) => fmtPct(v) },
  { key: "avgSessionsPerClient", label: "Avg Sessions / Client", fmt: (v: number) => fmtNum(v, 1) },
  { key: "clientChurnRate", label: "Client Churn Rate", fmt: (v: number) => fmtPct(v) },
  { key: "cancellationRate", label: "Cancellation Rate", fmt: (v: number) => fmtPct(v) },
  { key: "rebookRate", label: "Rebook Rate", fmt: (v: number) => fmtPct(v) },
  { key: "sessionRevenue", label: "Session Revenue", fmt: (v: number) => fmtCurrency(v) },
  { key: "avgRevenuePerSession", label: "Avg Revenue / Session", fmt: (v: number) => fmtCurrency(v) },
  { key: "totalIntakes", label: "Total Intakes", fmt: (v: number) => fmtNum(v) },
  { key: "totalNewIntakes", label: "Total New Intakes", fmt: (v: number) => fmtNum(v) },
  { key: "upcomingWeeklyBookings", label: "Upcoming Weekly Bookings", fmt: (v: number) => fmtNum(v) },
  { key: "overdueNotesCount", label: "Overdue Notes", fmt: (v: number) => fmtNum(v) },
] as const;

export default function ReportsPage() {
  const { dataset, settings, identity, dateRange, setDateRange } = useApp();
  const scoped = useMemo(() => getScopedClinicians(dataset, identity), [dataset, identity]);

  const [selectedIds, setSelectedIds] = useState<string[]>(scoped.map((c) => c.id));
  const [selectedMetrics, setSelectedMetrics] = useState<string[]>([
    "completedSessions", "utilizationRate", "clientRetentionRate", "cancellationRate", "sessionRevenue", "overdueNotesCount",
  ]);
  const [title, setTitle] = useState("Supervision Meeting Report");
  const [generated, setGenerated] = useState(false);

  function toggle(list: string[], setList: (v: string[]) => void, id: string) {
    setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  }

  const rows = selectedIds
    .map((id) => dataset.clinicians.find((c) => c.id === id)!)
    .filter(Boolean)
    .map((c) => ({ clinician: c, k: computeKpis(dataset, settings, { clinicianIds: [c.id], ...dateRange }) }));

  const totals = computeKpis(dataset, settings, { clinicianIds: selectedIds, ...dateRange });

  return (
    <div className="max-w-5xl space-y-5">
      <div className="no-print">
        <h1 className="text-lg font-semibold text-slate-900">Shareable Report Builder</h1>
        <p className="text-sm text-slate-500 mt-0.5">Pick a date range, clinicians, and metrics, then generate a printable report.</p>
      </div>

      {!generated && (
        <div className="space-y-4 no-print">
          <SectionCard title="Report details">
            <label className="block text-xs font-medium text-slate-600 mb-1.5">Report title</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm" />
            <div className="grid grid-cols-2 gap-3 mt-3">
              <label className="text-xs text-slate-500">
                Start date
                <input type="date" value={dateRange.startDate} onChange={(e) => setDateRange({ ...dateRange, startDate: e.target.value })} className="mt-1 w-full rounded-md border border-slate-200 px-2 py-1.5 text-sm" />
              </label>
              <label className="text-xs text-slate-500">
                End date
                <input type="date" value={dateRange.endDate} onChange={(e) => setDateRange({ ...dateRange, endDate: e.target.value })} className="mt-1 w-full rounded-md border border-slate-200 px-2 py-1.5 text-sm" />
              </label>
            </div>
          </SectionCard>

          <SectionCard title="Clinicians to include">
            <div className="flex flex-wrap gap-1.5">
              {scoped.map((c) => (
                <button
                  key={c.id}
                  onClick={() => toggle(selectedIds, setSelectedIds, c.id)}
                  className={`rounded-full px-2.5 py-1 text-xs ${
                    selectedIds.includes(c.id) ? "bg-teal-700 text-white" : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </SectionCard>

          <SectionCard title="Metrics to include">
            <div className="flex flex-wrap gap-1.5">
              {ALL_METRICS.map((m) => (
                <button
                  key={m.key}
                  onClick={() => toggle(selectedMetrics, setSelectedMetrics, m.key)}
                  className={`rounded-full px-2.5 py-1 text-xs ${
                    selectedMetrics.includes(m.key) ? "bg-teal-700 text-white" : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </SectionCard>

          <button
            onClick={() => setGenerated(true)}
            disabled={selectedIds.length === 0 || selectedMetrics.length === 0}
            className="rounded-md bg-teal-700 text-white text-sm font-medium px-4 py-2 hover:bg-teal-800 disabled:opacity-50"
          >
            Generate report
          </button>
        </div>
      )}

      {generated && (
        <div>
          <div className="no-print flex items-center gap-3 mb-4">
            <button onClick={() => setGenerated(false)} className="text-sm text-slate-500">
              ← Edit report
            </button>
            <button onClick={() => window.print()} className="rounded-md bg-teal-700 text-white text-sm font-medium px-4 py-2 hover:bg-teal-800">
              Print / Save as PDF
            </button>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-8 print:border-0 print:shadow-none">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4 mb-6">
              <div>
                <h2 className="text-xl font-semibold text-slate-900">{title}</h2>
                <p className="text-sm text-slate-500">
                  {fmtDate(dateRange.startDate)} – {fmtDate(dateRange.endDate)}
                </p>
              </div>
              <div className="text-right text-xs text-slate-400">
                <div className="font-semibold text-slate-600">PracticeVital</div>
                <div>Generated {fmtDate(dataset.generatedAt)}</div>
              </div>
            </div>

            <h3 className="text-sm font-semibold text-slate-700 mb-2">Practice-wide totals</h3>
            <div className="grid grid-cols-3 gap-3 mb-6">
              {ALL_METRICS.filter((m) => selectedMetrics.includes(m.key)).map((m) => (
                <div key={m.key} className="rounded-md bg-slate-50 px-3 py-2">
                  <div className="text-[11px] text-slate-500">{m.label}</div>
                  <div className="text-base font-semibold tabular-nums text-slate-900">{m.fmt(totals[m.key] as number)}</div>
                </div>
              ))}
            </div>

            <h3 className="text-sm font-semibold text-slate-700 mb-2">By clinician</h3>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wide text-slate-400 border-b border-slate-200">
                  <th className="py-1.5">Clinician</th>
                  {ALL_METRICS.filter((m) => selectedMetrics.includes(m.key)).map((m) => (
                    <th key={m.key} className="py-1.5 text-right">{m.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(({ clinician, k }) => (
                  <tr key={clinician.id} className="border-b border-slate-100 last:border-0">
                    <td className="py-1.5 text-slate-700">{clinician.name}</td>
                    {ALL_METRICS.filter((m) => selectedMetrics.includes(m.key)).map((m) => (
                      <td key={m.key} className="py-1.5 text-right tabular-nums text-slate-600">{m.fmt(k[m.key] as number)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
