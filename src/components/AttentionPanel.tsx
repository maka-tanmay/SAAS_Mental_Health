"use client";

import Link from "next/link";
import { AlertTriangle, CheckCircle2, Eye } from "lucide-react";
import type { ClientRisk, ClinicianRisk } from "@/lib/data/risk";

export function AttentionPanel({
  clinicianRisks,
  clientRisks,
  showClinicianLinks = true,
}: {
  clinicianRisks: ClinicianRisk[];
  clientRisks: ClientRisk[];
  showClinicianLinks?: boolean;
}) {
  const total = clinicianRisks.length + clientRisks.length;

  if (total === 0) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-emerald-200/80 bg-emerald-50/60 px-4 py-3">
        <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
        <p className="text-[13px] text-emerald-800">
          Nothing needs attention — caseloads, utilization, and cancellations are all within normal range.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-4">
      <div className="flex items-center gap-2 mb-3">
        <AlertTriangle size={14} className="text-amber-600 shrink-0" />
        <h3 className="text-[13px] font-semibold text-amber-900">
          {total} item{total !== 1 ? "s" : ""} need attention
        </h3>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
        {clinicianRisks.slice(0, 4).map((r) => (
          <div
            key={r.clinicianId}
            className="flex items-start gap-3 bg-white rounded-lg border border-amber-100/80 px-3 py-2.5"
          >
            <div className={`mt-0.5 h-1.5 w-1.5 rounded-full shrink-0 ${r.severity === "high" ? "bg-rose-500" : "bg-amber-400"}`} />
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                {showClinicianLinks ? (
                  <Link
                    href={`/clinicians/${r.clinicianId}`}
                    className="text-[13px] font-medium text-slate-800 hover:text-teal-700 truncate"
                  >
                    {r.clinicianName}
                  </Link>
                ) : (
                  <span className="text-[13px] font-medium text-slate-800 truncate">{r.clinicianName}</span>
                )}
                <span
                  className={`shrink-0 text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded ${
                    r.severity === "high"
                      ? "text-rose-700 bg-rose-50"
                      : "text-amber-700 bg-amber-50"
                  }`}
                >
                  {r.severity === "high" ? "High" : "Watch"}
                </span>
              </div>
              <ul className="text-[11px] text-slate-500 mt-0.5 space-y-0.5">
                {r.reasons.map((reason, i) => (
                  <li key={i}>{reason}</li>
                ))}
              </ul>
            </div>
          </div>
        ))}
        {clientRisks.slice(0, 4).map((r) => (
          <div
            key={r.clientId}
            className="flex items-start gap-3 bg-white rounded-lg border border-amber-100/80 px-3 py-2.5"
          >
            <Eye size={13} className="text-slate-400 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-medium text-slate-800 truncate">{r.clientName}</span>
                <span className="shrink-0 text-[10px] text-slate-400 truncate">{r.clinicianName}</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">{r.reason}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
