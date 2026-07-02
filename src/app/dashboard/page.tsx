"use client";

import { useMemo, useState } from "react";
import { useApp } from "@/lib/store/AppContext";
import { getScopedClinicians } from "@/lib/store/scope";
import { computeKpis, monthlyTrend, shiftPeriod } from "@/lib/data/kpi";
import { computeClinicianRisks, computeClientRisks } from "@/lib/data/risk";
import { fmtCurrency, fmtNum, fmtPct, deltaLabel } from "@/lib/format";
import { KpiCard, SectionCard, PageHeader, MetricGroup } from "@/components/Kpi";
import PeriodPicker from "@/components/PeriodPicker";
import { TrendLine, BreakdownBar } from "@/components/Charts";
import { AttentionPanel } from "@/components/AttentionPanel";
import type { Location, Team } from "@/lib/data/types";
import { SlidersHorizontal } from "lucide-react";

export default function DashboardPage() {
  const { dataset, settings, identity, dateRange } = useApp();
  const [team, setTeam] = useState<Team | "all">("all");
  const [location, setLocation] = useState<Location | "all">("all");
  const [filtersOpen, setFiltersOpen] = useState(false);

  const scoped = useMemo(
    () => getScopedClinicians(dataset, identity, { team, location }),
    [dataset, identity, team, location],
  );
  const clinicianIds = scoped.map((c) => c.id);

  const current = useMemo(
    () => computeKpis(dataset, settings, { clinicianIds, ...dateRange }),
    [dataset, settings, clinicianIds, dateRange],
  );
  const priorRange = shiftPeriod(dateRange.startDate, dateRange.endDate);
  const prior = useMemo(
    () => computeKpis(dataset, settings, { clinicianIds, ...priorRange }),
    [dataset, settings, clinicianIds, priorRange],
  );

  const clinicianRisks = useMemo(
    () => computeClinicianRisks(dataset, settings, clinicianIds),
    [dataset, settings, clinicianIds],
  );
  const clientRisks = useMemo(
    () => computeClientRisks(dataset, clinicianIds),
    [dataset, clinicianIds],
  );

  const trend = useMemo(
    () => monthlyTrend(dataset, settings, { clinicianIds }, 12),
    [dataset, settings, clinicianIds],
  );

  const canFilter = identity.role === "owner";
  const teamOptions: (Team | "all")[] = ["all", "Team Alpha", "Team Beta", "Team Gamma"];
  const locationOptions: (Location | "all")[] = ["all", "Downtown", "Northside", "Riverside"];

  const cancelData = [
    { name: "No-show", count: current.cancellationBreakdown.noShow },
    { name: "Late cancel", count: current.cancellationBreakdown.lateCancel },
    { name: "Client cancel", count: current.cancellationBreakdown.clientCancel },
    { name: "Clinician cancel", count: current.cancellationBreakdown.clinicianCancel },
  ];

  return (
    <div className="space-y-5 max-w-[1200px]">
      <PageHeader
        title="Practice Dashboard"
        subtitle={`${dateRange.startDate} → ${dateRange.endDate} · ${scoped.length} clinician${scoped.length !== 1 ? "s" : ""}`}
        action={
          <div className="flex items-center gap-2">
            {canFilter && (
              <button
                onClick={() => setFiltersOpen((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12px] font-medium transition-colors ${
                  filtersOpen || team !== "all" || location !== "all"
                    ? "border-teal-300 text-teal-700 bg-teal-50"
                    : "border-slate-200 text-slate-600 bg-white hover:border-slate-300"
                }`}
              >
                <SlidersHorizontal size={12} />
                Filter
                {(team !== "all" || location !== "all") && (
                  <span className="h-1.5 w-1.5 rounded-full bg-teal-500" />
                )}
              </button>
            )}
            <PeriodPicker />
          </div>
        }
      />

      {canFilter && filtersOpen && (
        <div className="flex gap-3 flex-wrap items-center p-4 rounded-xl border border-slate-200 bg-white">
          <FilterSelect
            label="Team"
            value={team}
            options={teamOptions}
            onChange={(v) => setTeam(v as Team | "all")}
          />
          <FilterSelect
            label="Location"
            value={location}
            options={locationOptions}
            onChange={(v) => setLocation(v as Location | "all")}
          />
          {(team !== "all" || location !== "all") && (
            <button
              onClick={() => { setTeam("all"); setLocation("all"); }}
              className="text-[12px] text-slate-400 hover:text-slate-600 underline"
            >
              Clear
            </button>
          )}
        </div>
      )}

      <AttentionPanel clinicianRisks={clinicianRisks} clientRisks={clientRisks} />

      {/* KPI Buckets */}
      <div className="space-y-3">
        {/* Demand */}
        <MetricGroup label="Demand" color="teal">
          <KpiCard label="Total Intakes" value={fmtNum(current.totalIntakes)} delta={deltaLabel(current.totalIntakes, prior.totalIntakes)} accent="teal" />
          <KpiCard label="New Intakes" value={fmtNum(current.totalNewIntakes)} delta={deltaLabel(current.totalNewIntakes, prior.totalNewIntakes)} accent="teal" />
        </MetricGroup>

        {/* Efficiency */}
        <MetricGroup label="Efficiency" color="blue">
          <KpiCard label="Completed Sessions" value={fmtNum(current.completedSessions)} delta={deltaLabel(current.completedSessions, prior.completedSessions)} accent="blue" />
          <KpiCard label="Avg Weekly Sessions" value={fmtNum(current.avgWeeklySessions, 1)} delta={deltaLabel(current.avgWeeklySessions, prior.avgWeeklySessions)} accent="blue" />
          <KpiCard label="Utilization Rate" value={fmtPct(current.utilizationRate)} delta={deltaLabel(current.utilizationRate, prior.utilizationRate)} accent="blue" />
          <KpiCard label="Cancellation Rate" value={fmtPct(current.cancellationRate)} deltaGood="down" delta={deltaLabel(current.cancellationRate, prior.cancellationRate)} accent="blue" />
          <KpiCard label="Upcoming Bookings" value={fmtNum(current.upcomingWeeklyBookings)} accent="blue" />
        </MetricGroup>

        {/* Client Experience */}
        <MetricGroup label="Client Experience" color="violet">
          <KpiCard label="Retention Rate" value={fmtPct(current.clientRetentionRate)} delta={deltaLabel(current.clientRetentionRate, prior.clientRetentionRate)} accent="violet" />
          <KpiCard label="Churn Rate" value={fmtPct(current.clientChurnRate)} deltaGood="down" delta={deltaLabel(current.clientChurnRate, prior.clientChurnRate)} accent="violet" />
          <KpiCard label="Avg Sessions / Client" value={fmtNum(current.avgSessionsPerClient, 1)} delta={deltaLabel(current.avgSessionsPerClient, prior.avgSessionsPerClient)} accent="violet" />
          <KpiCard label="Rebook Rate" value={fmtPct(current.rebookRate)} delta={deltaLabel(current.rebookRate, prior.rebookRate)} accent="violet" />
        </MetricGroup>

        {/* Financial */}
        <MetricGroup label="Financial" color="amber">
          <KpiCard label="Session Revenue" value={fmtCurrency(current.sessionRevenue)} delta={deltaLabel(current.sessionRevenue, prior.sessionRevenue)} accent="amber" />
          <KpiCard label="Avg Revenue / Session" value={fmtCurrency(current.avgRevenuePerSession)} delta={deltaLabel(current.avgRevenuePerSession, prior.avgRevenuePerSession)} accent="amber" />
          <KpiCard
            label="Overdue Notes"
            value={fmtNum(current.overdueNotesCount)}
            deltaGood="down"
            sublabel={`>${settings.notesDeadlineDays}d deadline`}
            accent="amber"
          />
        </MetricGroup>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SectionCard title="Completed sessions · trailing 12 months">
          <TrendLine
            data={trend}
            xKey="label"
            series={[{ key: "completedSessions", color: "#0f766e", name: "Completed sessions" }]}
            filled
          />
        </SectionCard>
        <SectionCard title="Session revenue · trailing 12 months">
          <TrendLine
            data={trend}
            xKey="label"
            series={[{ key: "revenue", color: "#0369a1", name: "Revenue" }]}
            formatter={(v) => fmtCurrency(v)}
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
        <SectionCard title="Cancellation breakdown · current period">
          <BreakdownBar
            data={cancelData}
            xKey="name"
            series={[
              { key: "count", color: "#f97316", name: "Sessions" },
            ]}
          />
        </SectionCard>
      </div>
    </div>
  );
}

function FilterSelect<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: T[];
  onChange: (v: T) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-[12px] text-slate-500 font-medium">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[12px] text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30"
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o === "all" ? `All ${label.toLowerCase()}s` : o}
          </option>
        ))}
      </select>
    </label>
  );
}
