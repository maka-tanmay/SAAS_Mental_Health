"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useApp } from "@/lib/store/AppContext";
import { getScopedClinicians } from "@/lib/store/scope";
import { computeKpis } from "@/lib/data/kpi";
import { fmtCurrency, fmtNum, fmtPct } from "@/lib/format";
import PeriodPicker from "@/components/PeriodPicker";
import { SectionCard, Pill, PageHeader, TableWrapper, Th, Td } from "@/components/Kpi";
import { BreakdownBar } from "@/components/Charts";
import { ArrowUpDown } from "lucide-react";
import type { Clinician } from "@/lib/data/types";

type GroupBy = "team" | "location" | "role";
type Metric = "completedSessions" | "utilizationRate" | "cancellationRate" | "clientRetentionRate" | "sessionRevenue" | "rebookRate";

const METRICS: { key: Metric; label: string; pct?: boolean; currency?: boolean }[] = [
  { key: "completedSessions", label: "Sessions" },
  { key: "utilizationRate", label: "Utilization", pct: true },
  { key: "cancellationRate", label: "Cancel Rate", pct: true },
  { key: "clientRetentionRate", label: "Retention", pct: true },
  { key: "rebookRate", label: "Rebook", pct: true },
  { key: "sessionRevenue", label: "Revenue", currency: true },
];

function groupKey(c: Clinician, groupBy: GroupBy): string {
  if (groupBy === "team") return c.team;
  if (groupBy === "location") return c.location;
  return c.role;
}

export default function TeamComparisonPage() {
  const { dataset, settings, identity, dateRange } = useApp();
  const [groupBy, setGroupBy] = useState<GroupBy>("team");
  const [sortKey, setSortKey] = useState<Metric>("utilizationRate");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const clinicians = useMemo(() => getScopedClinicians(dataset, identity), [dataset, identity]);

  const groups = useMemo(() => {
    const map = new Map<string, Clinician[]>();
    for (const c of clinicians) {
      const key = groupKey(c, groupBy);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(c);
    }
    return Array.from(map.entries()).map(([name, members]) => {
      const k = computeKpis(dataset, settings, { clinicianIds: members.map((m) => m.id), ...dateRange });
      return { name, members, k };
    });
  }, [clinicians, groupBy, dataset, settings, dateRange]);

  const sorted = [...groups].sort((a, b) => {
    const diff = a.k[sortKey] - b.k[sortKey];
    return sortDir === "desc" ? -diff : diff;
  });

  function formatMetric(value: number, m: (typeof METRICS)[number]) {
    if (m.pct) return fmtPct(value);
    if (m.currency) return fmtCurrency(value);
    return fmtNum(value, value < 10 ? 1 : 0);
  }

  function toggleSort(key: Metric) {
    if (sortKey === key) setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    else {
      setSortKey(key);
      setSortDir("desc");
    }
  }

  const chartData = sorted.map((g) => ({
    name: g.name,
    utilization: Math.round(g.k.utilizationRate * 1000) / 10,
    cancellation: Math.round(g.k.cancellationRate * 1000) / 10,
  }));

  return (
    <div className="max-w-[1100px] space-y-5">
      <PageHeader
        title="Team Comparison"
        subtitle="Compare clinicians grouped by supervisor team, location, or role."
        action={<PeriodPicker />}
      />

      {/* Group-by toggle */}
      <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100 w-fit">
        {(["team", "location", "role"] as GroupBy[]).map((g) => (
          <button
            key={g}
            onClick={() => setGroupBy(g)}
            className={`rounded-lg px-4 py-1.5 text-[12px] font-medium capitalize transition-all ${
              groupBy === g
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            By {g}
          </button>
        ))}
      </div>

      {/* Chart */}
      <SectionCard title={`Utilization vs. cancellation rate · by ${groupBy}`}>
        <BreakdownBar
          data={chartData}
          xKey="name"
          series={[
            { key: "utilization", color: "#0f766e", name: "Utilization %" },
            { key: "cancellation", color: "#f97316", name: "Cancel %" },
          ]}
          formatter={(v) => `${v}%`}
        />
      </SectionCard>

      {/* Table */}
      <TableWrapper>
        <table className="w-full text-[13px]">
          <thead>
            <tr>
              <Th>Group</Th>
              <Th right>Clinicians</Th>
              {METRICS.map((m) => (
                <th
                  key={m.key}
                  onClick={() => toggleSort(m.key)}
                  className="px-4 py-2.5 text-right text-[10px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-50 border-b border-slate-100 cursor-pointer hover:text-slate-600 select-none transition-colors"
                >
                  <span className="inline-flex items-center gap-1 justify-end">
                    {m.label}
                    <ArrowUpDown size={10} className={sortKey === m.key ? "text-teal-600" : "text-slate-300"} />
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map((g, i) => (
              <tr key={g.name} className="hover:bg-slate-50/60 transition-colors">
                <Td>
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-slate-800">{g.name}</span>
                    {i === 0 && <Pill tone="emerald">Top</Pill>}
                    {i === sorted.length - 1 && sorted.length > 1 && <Pill tone="rose">Lowest</Pill>}
                  </div>
                </Td>
                <Td right muted>{g.members.length}</Td>
                {METRICS.map((m) => (
                  <Td key={m.key} right>
                    <span className={sortKey === m.key ? "font-medium text-slate-900" : ""}>
                      {formatMetric(g.k[m.key], m)}
                    </span>
                  </Td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </TableWrapper>

      {/* Members grid */}
      <SectionCard title="Clinicians by group">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {sorted.map((g) => (
            <div key={g.name} className="rounded-xl border border-slate-100 p-3">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-2">{g.name}</div>
              <div className="flex flex-wrap gap-1.5">
                {g.members.map((m) => (
                  <Link
                    key={m.id}
                    href={`/clinicians/${m.id}`}
                    className="text-[12px] rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1 text-slate-700 hover:bg-teal-50 hover:border-teal-200 hover:text-teal-700 transition-colors"
                  >
                    {m.name}
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}
