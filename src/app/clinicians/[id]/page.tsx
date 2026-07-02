"use client";

import { useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useApp } from "@/lib/store/AppContext";
import { computeKpis, monthlyTrend, shiftPeriod } from "@/lib/data/kpi";
import { computeClientRisks, computeClinicianRisks } from "@/lib/data/risk";
import { fmtCurrency, fmtDate, fmtNum, fmtPct, deltaLabel } from "@/lib/format";
import { KpiCard, SectionCard, Pill, PageHeader } from "@/components/Kpi";
import PeriodPicker from "@/components/PeriodPicker";
import { TrendLine } from "@/components/Charts";
import { AttentionPanel } from "@/components/AttentionPanel";
import { ArrowLeft, MapPin, Award, Users } from "lucide-react";

export default function ClinicianDashboardPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { dataset, settings, identity, dateRange } = useApp();
  const clinicianId = params.id;

  const clinician = dataset.clinicians.find((c) => c.id === clinicianId);

  const allowed =
    identity.role === "owner" ||
    (identity.role === "supervisor" && clinician?.team === identity.team) ||
    (identity.role === "clinician" && identity.clinicianId === clinicianId);

  const current = useMemo(
    () => computeKpis(dataset, settings, { clinicianIds: [clinicianId], ...dateRange }),
    [dataset, settings, clinicianId, dateRange],
  );
  const priorRange = shiftPeriod(dateRange.startDate, dateRange.endDate);
  const prior = useMemo(
    () => computeKpis(dataset, settings, { clinicianIds: [clinicianId], ...priorRange }),
    [dataset, settings, clinicianId, priorRange],
  );
  const clinicianRisks = useMemo(
    () => computeClinicianRisks(dataset, settings, [clinicianId]),
    [dataset, settings, clinicianId],
  );
  const clientRisks = useMemo(
    () => computeClientRisks(dataset, [clinicianId]),
    [dataset, clinicianId],
  );

  const trend = useMemo(
    () => monthlyTrend(dataset, settings, { clinicianIds: [clinicianId] }, 12),
    [dataset, settings, clinicianId],
  );

  if (!clinician) {
    return <p className="text-[13px] text-slate-500">Clinician not found.</p>;
  }

  if (!allowed) {
    return (
      <div className="max-w-md rounded-xl border border-slate-200 bg-white p-6">
        <p className="text-[13px] text-slate-600">You don&apos;t have visibility into this clinician&apos;s dashboard.</p>
        <button
          onClick={() => router.push("/dashboard")}
          className="mt-3 text-[13px] text-teal-700 underline"
        >
          Back to dashboard
        </button>
      </div>
    );
  }

  const goal = settings.weeklyGoals[clinician.id] ?? clinician.weeklyGoal;
  const weeks = Math.max(
    (new Date(dateRange.endDate).getTime() - new Date(dateRange.startDate).getTime()) / 86400000 / 7,
    1,
  );
  const goalTarget = goal * weeks;
  const goalProgress = Math.min(current.completedSessions / goalTarget, 1.4);
  const goalPct = Math.min(goalProgress * 100, 100);

  return (
    <div className="max-w-[1100px] space-y-5">
      {/* Breadcrumb */}
      {identity.role !== "clinician" && (
        <Link
          href="/clinicians"
          className="inline-flex items-center gap-1.5 text-[12px] text-slate-400 hover:text-slate-600 transition-colors"
        >
          <ArrowLeft size={13} />
          All clinicians
        </Link>
      )}

      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-4">
          <div className="h-12 w-12 rounded-xl bg-teal-100 flex items-center justify-center text-teal-700 font-bold text-lg shrink-0">
            {clinician.name.split(" ").map((n) => n[0]).join("").slice(0, 2)}
          </div>
          <div>
            <PageHeader title={clinician.name} />
            <div className="flex items-center gap-3 -mt-4">
              <span className="flex items-center gap-1 text-[12px] text-slate-500">
                <Award size={12} className="text-slate-400" />
                {clinician.role}
              </span>
              <span className="flex items-center gap-1 text-[12px] text-slate-500">
                <Users size={12} className="text-slate-400" />
                {clinician.team}
              </span>
              <span className="flex items-center gap-1 text-[12px] text-slate-500">
                <MapPin size={12} className="text-slate-400" />
                {clinician.location}
              </span>
            </div>
          </div>
        </div>
        <PeriodPicker />
      </div>

      <AttentionPanel clinicianRisks={clinicianRisks} clientRisks={clientRisks} showClinicianLinks={false} />

      {/* Goal progress */}
      <SectionCard title="Progress toward weekly session goal">
        <div className="space-y-3">
          <div className="flex items-center gap-4">
            <div className="flex-1 h-2.5 rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  goalProgress >= 1
                    ? "bg-emerald-500"
                    : goalProgress >= 0.7
                      ? "bg-amber-400"
                      : "bg-rose-400"
                }`}
                style={{ width: `${goalPct}%` }}
              />
            </div>
            <div className="text-[13px] tabular-nums text-slate-600 whitespace-nowrap font-medium">
              {fmtNum(current.completedSessions)} / {fmtNum(goalTarget, 0)}
              <span className="text-slate-400 font-normal ml-1.5">({fmtPct(goalProgress)})</span>
            </div>
          </div>
          <p className="text-[11px] text-slate-400">
            Weekly goal: <strong className="text-slate-600">{goal} sessions/week</strong>
          </p>
        </div>
      </SectionCard>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard label="Completed Sessions" value={fmtNum(current.completedSessions)} delta={deltaLabel(current.completedSessions, prior.completedSessions)} />
        <KpiCard label="Utilization Rate" value={fmtPct(current.utilizationRate)} delta={deltaLabel(current.utilizationRate, prior.utilizationRate)} />
        <KpiCard label="Cancellation Rate" value={fmtPct(current.cancellationRate)} deltaGood="down" delta={deltaLabel(current.cancellationRate, prior.cancellationRate)} />
        <KpiCard label="Rebook Rate" value={fmtPct(current.rebookRate)} delta={deltaLabel(current.rebookRate, prior.rebookRate)} />
        <KpiCard label="Client Retention" value={fmtPct(current.clientRetentionRate)} delta={deltaLabel(current.clientRetentionRate, prior.clientRetentionRate)} />
        <KpiCard label="Avg Sessions / Client" value={fmtNum(current.avgSessionsPerClient, 1)} delta={deltaLabel(current.avgSessionsPerClient, prior.avgSessionsPerClient)} />
        <KpiCard label="Session Revenue" value={fmtCurrency(current.sessionRevenue)} delta={deltaLabel(current.sessionRevenue, prior.sessionRevenue)} />
        <KpiCard label="Overdue Notes" value={fmtNum(current.overdueNotesCount)} deltaGood="down" />
      </div>

      {/* Trend charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SectionCard title="Sessions · trailing 12 months">
          <TrendLine
            data={trend}
            xKey="label"
            series={[{ key: "completedSessions", color: "#0f766e", name: "Completed" }]}
            filled
          />
        </SectionCard>
        <SectionCard title="Utilization vs. cancellation rate">
          <TrendLine
            data={trend}
            xKey="label"
            series={[
              { key: "utilizationRate", color: "#0f766e", name: "Utilization" },
              { key: "cancellationRate", color: "#dc2626", name: "Cancellation" },
            ]}
            formatter={(v) => fmtPct(v, 0)}
          />
        </SectionCard>
      </div>

      {/* Overdue notes */}
      <SectionCard title={`Overdue clinical notes (${current.overdueNotesCount})`}>
        {current.overdueNotes.length === 0 ? (
          <p className="text-[13px] text-slate-400 py-2">No overdue documentation — caseload is current.</p>
        ) : (
          <table className="w-full text-[13px]">
            <thead>
              <tr className="text-left text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-100">
                <th className="py-2">Client</th>
                <th className="py-2">Session date</th>
                <th className="py-2 text-right">Days overdue</th>
              </tr>
            </thead>
            <tbody>
              {current.overdueNotes.slice(0, 12).map((n) => (
                <tr key={n.sessionId} className="border-b border-slate-50 last:border-0">
                  <td className="py-2 text-slate-700">{n.clientName}</td>
                  <td className="py-2 text-slate-500">{fmtDate(n.sessionDate)}</td>
                  <td className="py-2 text-right">
                    <Pill tone={n.daysOverdue > 14 ? "rose" : "amber"}>{n.daysOverdue}d</Pill>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </SectionCard>
    </div>
  );
}
