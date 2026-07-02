"use client";

import { useMemo, useState } from "react";
import { useApp } from "@/lib/store/AppContext";
import { getScopedClinicians } from "@/lib/store/scope";
import { computeRetentionCurve } from "@/lib/data/kpi";
import { fmtPct } from "@/lib/format";
import { SectionCard, Pill, PageHeader } from "@/components/Kpi";
import { TrendLine } from "@/components/Charts";
import { AlertTriangle } from "lucide-react";
import type { Team } from "@/lib/data/types";

export default function RetentionPage() {
  const { dataset, identity } = useApp();
  const [team, setTeam] = useState<Team | "all">("all");
  const [clinicianId, setClinicianId] = useState<string>("all");

  const scoped = useMemo(
    () => getScopedClinicians(dataset, identity, { team }),
    [dataset, identity, team],
  );
  const clinicianIds = clinicianId === "all" ? scoped.map((c) => c.id) : [clinicianId];

  const curve = useMemo(() => computeRetentionCurve(dataset, clinicianIds), [dataset, clinicianIds]);

  const canFilter = identity.role !== "clinician";
  const teamOptions: (Team | "all")[] = ["all", "Team Alpha", "Team Beta", "Team Gamma"];

  return (
    <div className="max-w-5xl space-y-5">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <PageHeader
          title="Retention Over Time"
          subtitle="What share of clients are still engaged at each session count or day milestone."
        />
        {canFilter && (
          <div className="flex gap-3 flex-wrap items-center p-3 rounded-xl border border-slate-200 bg-white">
            <label className="flex items-center gap-2 text-[12px] text-slate-500 font-medium">
              Team
              <select
                value={team}
                onChange={(e) => setTeam(e.target.value as Team | "all")}
                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[12px] text-slate-700 bg-white focus:outline-none"
              >
                {teamOptions.map((t) => (
                  <option key={t} value={t}>{t === "all" ? "All teams" : t}</option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 text-[12px] text-slate-500 font-medium">
              Clinician
              <select
                value={clinicianId}
                onChange={(e) => setClinicianId(e.target.value)}
                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[12px] text-slate-700 bg-white focus:outline-none"
              >
                <option value="all">All clinicians</option>
                {scoped.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </label>
          </div>
        )}
      </div>

      {curve.dropOffMilestone && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200/80 bg-amber-50/60 px-4 py-3">
          <AlertTriangle size={15} className="text-amber-600 shrink-0 mt-0.5" />
          <p className="text-[13px] text-amber-800">
            Biggest drop-off:{" "}
            <strong>
              {curve.dropOffMilestone.type === "session"
                ? `session ${curve.dropOffMilestone.milestone}`
                : `day ${curve.dropOffMilestone.milestone}`}
            </strong>
            . Consider adding a proactive check-in workflow around this point.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SectionCard title="% of clients still engaged · by session count">
          <TrendLine
            data={curve.bySession.map((p) => ({ label: p.label, rate: p.rate }))}
            xKey="label"
            series={[{ key: "rate", color: "#0f766e", name: "Retained" }]}
            formatter={(v) => fmtPct(v, 0)}
          />
        </SectionCard>
        <SectionCard title="% of clients still engaged · by days since intake">
          <TrendLine
            data={curve.byDay.map((p) => ({ label: p.label, rate: p.rate }))}
            xKey="label"
            series={[{ key: "rate", color: "#7c3aed", name: "Retained" }]}
            formatter={(v) => fmtPct(v, 0)}
          />
        </SectionCard>
      </div>

      <SectionCard title="Cohort detail">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="text-left text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-100">
              <th className="pb-2">Milestone</th>
              <th className="pb-2 text-right">Eligible</th>
              <th className="pb-2 text-right">Still engaged</th>
              <th className="pb-2 text-right">Rate</th>
            </tr>
          </thead>
          <tbody>
            {[...curve.bySession, ...curve.byDay].map((p) => (
              <tr key={p.label} className="border-b border-slate-50 last:border-0">
                <td className="py-2 text-slate-700">{p.label}</td>
                <td className="py-2 text-right tabular-nums text-slate-500">{p.eligible}</td>
                <td className="py-2 text-right tabular-nums text-slate-500">{p.retained}</td>
                <td className="py-2 text-right">
                  <Pill tone={p.rate >= 0.6 ? "emerald" : p.rate >= 0.4 ? "amber" : "rose"}>
                    {fmtPct(p.rate)}
                  </Pill>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </SectionCard>
    </div>
  );
}
