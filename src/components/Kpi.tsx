"use client";

import { TrendingUp, TrendingDown, Minus } from "lucide-react";

export function KpiCard({
  label,
  value,
  delta,
  deltaGood,
  sublabel,
  accent,
}: {
  label: string;
  value: string;
  delta?: { pct: number; up: boolean } | null;
  deltaGood?: "up" | "down";
  sublabel?: string;
  accent?: "teal" | "blue" | "violet" | "amber";
}) {
  const good = deltaGood ?? "up";
  const isGood = delta ? (good === "up" ? delta.up : !delta.up) : null;

  const accentBar: Record<string, string> = {
    teal: "bg-teal-500",
    blue: "bg-blue-500",
    violet: "bg-violet-500",
    amber: "bg-amber-400",
  };

  return (
    <div className="rounded-xl border border-slate-200/80 bg-white p-4 flex flex-col gap-2 shadow-[0_1px_2px_0_rgba(0,0,0,0.04)]">
      {accent && <div className={`h-0.5 w-6 rounded-full ${accentBar[accent] ?? "bg-teal-500"}`} />}
      <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wide">{label}</div>
      <div className="text-[22px] font-semibold tracking-tight tabular-nums text-slate-900 leading-none">{value}</div>
      <div className="flex items-center gap-2 min-h-[18px]">
        {delta ? (
          <span
            className={`inline-flex items-center gap-0.5 text-[11px] font-medium tabular-nums rounded-full px-1.5 py-0.5 ${
              isGood
                ? "text-emerald-700 bg-emerald-50"
                : "text-rose-600 bg-rose-50"
            }`}
          >
            {delta.up ? <TrendingUp size={10} strokeWidth={2.5} /> : <TrendingDown size={10} strokeWidth={2.5} />}
            {Math.abs(delta.pct * 100).toFixed(1)}%
          </span>
        ) : delta === null ? (
          <span className="inline-flex items-center gap-0.5 text-[11px] text-slate-400">
            <Minus size={10} /> —
          </span>
        ) : null}
        {sublabel && <span className="text-[11px] text-slate-400">{sublabel}</span>}
      </div>
    </div>
  );
}

export function SectionCard({
  title,
  action,
  children,
  noPad,
}: {
  title?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  noPad?: boolean;
}) {
  return (
    <div className="rounded-xl border border-slate-200/80 bg-white shadow-[0_1px_2px_0_rgba(0,0,0,0.04)]">
      {title && (
        <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-slate-100">
          <h3 className="text-[13px] font-semibold text-slate-800">{title}</h3>
          {action && <div>{action}</div>}
        </div>
      )}
      <div className={noPad ? "" : "p-5"}>{children}</div>
    </div>
  );
}

export function MetricGroup({
  label,
  color,
  children,
}: {
  label: string;
  color: "teal" | "blue" | "violet" | "amber";
  children: React.ReactNode;
}) {
  const border: Record<string, string> = {
    teal: "border-teal-200 bg-teal-50/40",
    blue: "border-blue-200 bg-blue-50/40",
    violet: "border-violet-200 bg-violet-50/40",
    amber: "border-amber-200 bg-amber-50/40",
  };
  const text: Record<string, string> = {
    teal: "text-teal-700",
    blue: "text-blue-700",
    violet: "text-violet-700",
    amber: "text-amber-700",
  };
  return (
    <div className={`rounded-xl border p-4 ${border[color]}`}>
      <div className={`text-[10px] font-semibold uppercase tracking-widest mb-3 ${text[color]}`}>{label}</div>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3">{children}</div>
    </div>
  );
}

export function Pill({
  children,
  tone = "slate",
}: {
  children: React.ReactNode;
  tone?: "slate" | "emerald" | "rose" | "amber" | "blue";
}) {
  const tones: Record<string, string> = {
    slate: "bg-slate-100 text-slate-600",
    emerald: "bg-emerald-50 text-emerald-700 border border-emerald-200/60",
    rose: "bg-rose-50 text-rose-700 border border-rose-200/60",
    amber: "bg-amber-50 text-amber-700 border border-amber-200/60",
    blue: "bg-blue-50 text-blue-700 border border-blue-200/60",
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 flex-wrap mb-5">
      <div>
        <h1 className="text-[17px] font-semibold text-slate-900 tracking-tight">{title}</h1>
        {subtitle && <p className="text-[13px] text-slate-500 mt-0.5">{subtitle}</p>}
      </div>
      {action && <div className="flex items-center gap-2">{action}</div>}
    </div>
  );
}

export function TableWrapper({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-200/80 bg-white shadow-[0_1px_2px_0_rgba(0,0,0,0.04)] overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-[13px]">{children}</table>
      </div>
    </div>
  );
}

export function Th({ children, right }: { children: React.ReactNode; right?: boolean }) {
  return (
    <th
      className={`px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-50 border-b border-slate-100 ${right ? "text-right" : "text-left"}`}
    >
      {children}
    </th>
  );
}

export function Td({ children, right, muted }: { children: React.ReactNode; right?: boolean; muted?: boolean }) {
  return (
    <td
      className={`px-4 py-2.5 border-b border-slate-50 last-of-type:border-0 ${right ? "text-right tabular-nums" : ""} ${muted ? "text-slate-400" : "text-slate-700"}`}
    >
      {children}
    </td>
  );
}
