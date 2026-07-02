"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useApp } from "@/lib/store/AppContext";
import { getScopedClinicians } from "@/lib/store/scope";
import { computeKpis } from "@/lib/data/kpi";
import { fmtNum, fmtPct } from "@/lib/format";
import { Pill, SectionCard, PageHeader, TableWrapper, Th, Td } from "@/components/Kpi";
import { ArrowUpRight } from "lucide-react";

const STATUS_TONE = {
  "on-target": "emerald",
  over: "rose",
  under: "amber",
} as const;

const STATUS_LABEL = {
  "on-target": "On target",
  over: "Over target",
  under: "Under target",
} as const;

export default function CaseloadsPage() {
  const { dataset, settings, identity, dateRange } = useApp();

  const clinicians = useMemo(() => getScopedClinicians(dataset, identity), [dataset, identity]);

  const rows = clinicians.map((c) => {
    const goal = settings.weeklyGoals[c.id] ?? c.weeklyGoal;
    const targetCaseload = Math.round(goal * 1.3);
    const activeClients = dataset.clients.filter((cl) => cl.clinicianId === c.id && cl.status === "active").length;
    const k = computeKpis(dataset, settings, { clinicianIds: [c.id], ...dateRange });
    const variance = targetCaseload > 0 ? (activeClients - targetCaseload) / targetCaseload : 0;
    const status: "under" | "over" | "on-target" = variance < -0.15 ? "under" : variance > 0.15 ? "over" : "on-target";
    return { clinician: c, targetCaseload, activeClients, k, status };
  });

  const summary = {
    onTarget: rows.filter((r) => r.status === "on-target").length,
    over: rows.filter((r) => r.status === "over").length,
    under: rows.filter((r) => r.status === "under").length,
  };

  return (
    <div className="max-w-[1100px] space-y-5">
      <PageHeader
        title="Current Caseloads"
        subtitle="Active client counts vs. target, rebook rate, and upcoming bookings per clinician."
      />

      {/* Summary bar */}
      <div className="flex gap-3">
        {[
          { label: "On target", count: summary.onTarget, tone: "emerald" as const },
          { label: "Over target", count: summary.over, tone: "rose" as const },
          { label: "Under target", count: summary.under, tone: "amber" as const },
        ].map((s) => (
          <div key={s.label} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5">
            <span className="text-[20px] font-semibold tabular-nums text-slate-900">{s.count}</span>
            <Pill tone={s.tone}>{s.label}</Pill>
          </div>
        ))}
      </div>

      {/* Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {rows.map(({ clinician, targetCaseload, activeClients, k, status }) => {
          const fillPct = Math.min((activeClients / (targetCaseload || 1)) * 100, 130);
          return (
            <div key={clinician.id} className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_2px_0_rgba(0,0,0,0.04)]">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <Link
                    href={`/clinicians/${clinician.id}`}
                    className="text-[13px] font-semibold text-slate-800 hover:text-teal-700 inline-flex items-center gap-1"
                  >
                    {clinician.name}
                    <ArrowUpRight size={11} className="opacity-40" />
                  </Link>
                  <div className="text-[11px] text-slate-400 mt-0.5">{clinician.team} · {clinician.location}</div>
                </div>
                <Pill tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Pill>
              </div>

              {/* Caseload fill bar */}
              <div className="mb-3">
                <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                  <span>{activeClients} active</span>
                  <span>{targetCaseload} target</span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      status === "on-target" ? "bg-emerald-400" : status === "over" ? "bg-rose-400" : "bg-amber-400"
                    }`}
                    style={{ width: `${Math.min(fillPct, 100)}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-slate-50 px-3 py-2">
                  <div className="text-[17px] font-semibold tabular-nums text-slate-900">{fmtPct(k.rebookRate, 0)}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">Rebook rate</div>
                </div>
                <div className="rounded-lg bg-slate-50 px-3 py-2">
                  <div className="text-[17px] font-semibold tabular-nums text-slate-900">{fmtNum(k.upcomingWeeklyBookings)}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">Upcoming bookings</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Table */}
      <SectionCard title="Practice-wide caseload summary">
        <TableWrapper>
          <table className="w-full text-[13px]">
            <thead>
              <tr>
                <Th>Clinician</Th>
                <Th right>Active</Th>
                <Th right>Target</Th>
                <Th right>Rebook rate</Th>
                <Th right>Upcoming bookings</Th>
                <Th right>Status</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ clinician, targetCaseload, activeClients, k, status }) => (
                <tr key={clinician.id} className="hover:bg-slate-50/60 transition-colors">
                  <Td>
                    <Link href={`/clinicians/${clinician.id}`} className="font-medium hover:text-teal-700">
                      {clinician.name}
                    </Link>
                  </Td>
                  <Td right>{activeClients}</Td>
                  <Td right muted>{targetCaseload}</Td>
                  <Td right>{fmtPct(k.rebookRate)}</Td>
                  <Td right>{fmtNum(k.upcomingWeeklyBookings)}</Td>
                  <td className="px-4 py-2.5 text-right border-b border-slate-50">
                    <Pill tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Pill>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrapper>
      </SectionCard>
    </div>
  );
}
