"use client";

import { useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/lib/store/AppContext";
import { getScopedClinicians } from "@/lib/store/scope";
import { computeKpis } from "@/lib/data/kpi";
import { fmtNum, fmtPct } from "@/lib/format";
import { Pill, PageHeader, TableWrapper, Th, Td } from "@/components/Kpi";
import PeriodPicker from "@/components/PeriodPicker";
import { ArrowUpRight } from "lucide-react";

export default function CliniciansListPage() {
  const { dataset, settings, identity, dateRange } = useApp();
  const router = useRouter();

  useEffect(() => {
    if (identity.role === "clinician" && identity.clinicianId) {
      router.replace(`/clinicians/${identity.clinicianId}`);
    }
  }, [identity, router]);

  const clinicians = useMemo(() => getScopedClinicians(dataset, identity), [dataset, identity]);

  const rows = clinicians
    .map((c) => {
      const k = computeKpis(dataset, settings, { clinicianIds: [c.id], ...dateRange });
      return { clinician: c, k };
    })
    .sort((a, b) => b.k.utilizationRate - a.k.utilizationRate);

  if (identity.role === "clinician") return null;

  return (
    <div className="max-w-5xl space-y-4">
      <PageHeader
        title="Clinicians"
        subtitle={`${dateRange.startDate} → ${dateRange.endDate} · sorted by utilization`}
        action={<PeriodPicker />}
      />

      <TableWrapper>
        <table className="w-full text-[13px]">
          <thead>
            <tr>
              <Th>Clinician</Th>
              <Th>Team</Th>
              <Th>Location</Th>
              <Th right>Wkly Goal</Th>
              <Th right>Completed</Th>
              <Th right>Utilization</Th>
              <Th right>Cancel Rate</Th>
              <Th right>Overdue Notes</Th>
              <Th right>Status</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ clinician: c, k }) => {
              const goal = settings.weeklyGoals[c.id] ?? c.weeklyGoal;
              const isAtRisk = k.utilizationRate < 0.6 || k.cancellationRate > 0.3;
              return (
                <tr
                  key={c.id}
                  className="hover:bg-slate-50/60 transition-colors group"
                >
                  <Td>
                    <div>
                      <Link
                        href={`/clinicians/${c.id}`}
                        className="font-medium text-slate-800 hover:text-teal-700 inline-flex items-center gap-1 group-hover:gap-1.5 transition-all"
                      >
                        {c.name}
                        <ArrowUpRight size={12} className="opacity-0 group-hover:opacity-60 transition-opacity" />
                      </Link>
                      <div className="text-[11px] text-slate-400">{c.role}</div>
                    </div>
                  </Td>
                  <Td muted>{c.team}</Td>
                  <Td muted>{c.location}</Td>
                  <Td right><span className="text-slate-500">{goal}/wk</span></Td>
                  <Td right>{fmtNum(k.completedSessions)}</Td>
                  <Td right>
                    <span className={k.utilizationRate >= 0.75 ? "text-emerald-700 font-medium" : k.utilizationRate < 0.6 ? "text-rose-600 font-medium" : "text-slate-700"}>
                      {fmtPct(k.utilizationRate)}
                    </span>
                  </Td>
                  <Td right>
                    <span className={k.cancellationRate > 0.3 ? "text-rose-600 font-medium" : "text-slate-700"}>
                      {fmtPct(k.cancellationRate)}
                    </span>
                  </Td>
                  <Td right>
                    {k.overdueNotesCount > 0 ? (
                      <Pill tone="amber">{k.overdueNotesCount}</Pill>
                    ) : (
                      <span className="text-slate-300">—</span>
                    )}
                  </Td>
                  <Td right>
                    {isAtRisk ? <Pill tone="rose">At risk</Pill> : <Pill tone="emerald">Good</Pill>}
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TableWrapper>
    </div>
  );
}
