"use client";

import { useMemo, useState } from "react";
import { useApp } from "@/lib/store/AppContext";
import { getScopedClinicians } from "@/lib/store/scope";
import { computeKpis } from "@/lib/data/kpi";
import { fmtDate, fmtNum } from "@/lib/format";
import { Pill, SectionCard, PageHeader, TableWrapper, Th, Td } from "@/components/Kpi";
import { Download, ArrowUpDown } from "lucide-react";

type SortKey = "daysOverdue" | "clinicianName" | "sessionDate";

export default function CompliancePage() {
  const { dataset, settings, identity, dateRange } = useApp();
  const [sortKey, setSortKey] = useState<SortKey>("daysOverdue");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const clinicians = useMemo(() => getScopedClinicians(dataset, identity), [dataset, identity]);
  const clinicianIds = clinicians.map((c) => c.id);

  const k = useMemo(
    () => computeKpis(dataset, settings, { clinicianIds, ...dateRange }),
    [dataset, settings, clinicianIds, dateRange],
  );

  const byClinician = useMemo(() => {
    const map = new Map<string, { name: string; count: number; totalDays: number }>();
    for (const n of k.overdueNotes) {
      if (!map.has(n.clinicianId)) map.set(n.clinicianId, { name: n.clinicianName, count: 0, totalDays: 0 });
      const entry = map.get(n.clinicianId)!;
      entry.count++;
      entry.totalDays += n.daysOverdue;
    }
    return Array.from(map.values())
      .map((e) => ({ ...e, avgDays: e.totalDays / e.count }))
      .sort((a, b) => b.count - a.count);
  }, [k]);

  const sortedNotes = [...k.overdueNotes].sort((a, b) => {
    let diff = 0;
    if (sortKey === "daysOverdue") diff = a.daysOverdue - b.daysOverdue;
    else if (sortKey === "clinicianName") diff = a.clinicianName.localeCompare(b.clinicianName);
    else diff = a.sessionDate.localeCompare(b.sessionDate);
    return sortDir === "desc" ? -diff : diff;
  });

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    else { setSortKey(key); setSortDir("desc"); }
  }

  function exportCsv() {
    const header = ["Clinician", "Client", "Session Date", "Days Overdue"];
    const rows = sortedNotes.map((n) => [n.clinicianName, n.clientName, n.sessionDate, String(n.daysOverdue)]);
    const csv = [header, ...rows].map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `overdue-notes-${dateRange.startDate}-to-${dateRange.endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="max-w-5xl space-y-5">
      <PageHeader
        title="Overdue Clinical Notes"
        subtitle={`Notes deadline: ${settings.notesDeadlineDays} days · ${k.overdueNotesCount} sessions overdue`}
        action={
          <button
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[12px] font-medium text-slate-600 hover:border-teal-300 hover:text-teal-700 transition-colors"
          >
            <Download size={12} />
            Export CSV
          </button>
        }
      />

      {/* Summary by clinician */}
      <SectionCard title="By clinician">
        {byClinician.length === 0 ? (
          <p className="text-[13px] text-slate-400 py-2">No overdue notes in this period.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {byClinician.map((c) => (
              <div
                key={c.name}
                className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/60 px-4 py-3"
              >
                <div>
                  <div className="text-[13px] font-medium text-slate-800">{c.name}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{c.count} overdue note{c.count !== 1 ? "s" : ""}</div>
                </div>
                <Pill tone={c.avgDays > 14 ? "rose" : "amber"}>
                  avg {fmtNum(c.avgDays, 1)}d
                </Pill>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      {/* Full list */}
      <TableWrapper>
        <table className="w-full text-[13px]">
          <thead>
            <tr>
              <th
                className="px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-50 border-b border-slate-100 cursor-pointer hover:text-slate-600 select-none"
                onClick={() => toggleSort("clinicianName")}
              >
                <span className="inline-flex items-center gap-1">
                  Clinician <ArrowUpDown size={10} className={sortKey === "clinicianName" ? "text-teal-600" : "text-slate-300"} />
                </span>
              </th>
              <Th>Client</Th>
              <th
                className="px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-50 border-b border-slate-100 cursor-pointer hover:text-slate-600 select-none"
                onClick={() => toggleSort("sessionDate")}
              >
                <span className="inline-flex items-center gap-1">
                  Session date <ArrowUpDown size={10} className={sortKey === "sessionDate" ? "text-teal-600" : "text-slate-300"} />
                </span>
              </th>
              <th
                className="px-4 py-2.5 text-right text-[10px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-50 border-b border-slate-100 cursor-pointer hover:text-slate-600 select-none"
                onClick={() => toggleSort("daysOverdue")}
              >
                <span className="inline-flex items-center gap-1 justify-end">
                  Days overdue <ArrowUpDown size={10} className={sortKey === "daysOverdue" ? "text-teal-600" : "text-slate-300"} />
                </span>
              </th>
            </tr>
          </thead>
          <tbody>
            {sortedNotes.slice(0, 50).map((n) => (
              <tr key={n.sessionId} className="hover:bg-slate-50/60 transition-colors">
                <Td>{n.clinicianName}</Td>
                <Td muted>{n.clientName}</Td>
                <Td muted>{fmtDate(n.sessionDate)}</Td>
                <td className="px-4 py-2.5 text-right border-b border-slate-50">
                  <Pill tone={n.daysOverdue > 14 ? "rose" : "amber"}>{n.daysOverdue}d</Pill>
                </td>
              </tr>
            ))}
            {sortedNotes.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-[13px] text-slate-400">
                  No overdue notes in this period.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </TableWrapper>
      {sortedNotes.length > 50 && (
        <p className="text-[12px] text-slate-400">Showing 50 of {sortedNotes.length}. Export CSV for the full list.</p>
      )}
    </div>
  );
}
