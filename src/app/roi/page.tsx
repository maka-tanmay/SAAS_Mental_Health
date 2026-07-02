"use client";

import { useMemo, useState } from "react";
import { useApp } from "@/lib/store/AppContext";
import { ADDED_SESSION_VALUE, tierForClinicianCount } from "@/lib/pricing";
import { fmtCurrency } from "@/lib/format";
import { SectionCard, PageHeader } from "@/components/Kpi";
import { BreakdownBar } from "@/components/Charts";
import { TrendingUp } from "lucide-react";

export default function RoiCalculatorPage() {
  const { dataset } = useApp();
  const activeCount = dataset.clinicians.filter((c) => c.active).length;

  const [hoursSaved, setHoursSaved] = useState(8);
  const [hourlyRate, setHourlyRate] = useState(25);
  const [addedSessions, setAddedSessions] = useState(1.5);
  const [numClinicians, setNumClinicians] = useState(activeCount);
  const [overrideCost, setOverrideCost] = useState<number | null>(null);

  const tier = tierForClinicianCount(numClinicians);
  const autoCost = tier.monthly ?? 0;
  const monthlyCost = overrideCost ?? autoCost;

  const adminSavings = hoursSaved * hourlyRate;
  const revenueGain = addedSessions * numClinicians * ADDED_SESSION_VALUE;
  const totalBenefit = adminSavings + revenueGain;
  const roi = totalBenefit - monthlyCost;
  const roiMultiple = monthlyCost > 0 ? totalBenefit / monthlyCost : 0;

  const chartData = useMemo(
    () => [
      { name: "Admin savings", value: Math.round(adminSavings) },
      { name: "Revenue gain", value: Math.round(revenueGain) },
      { name: "PV cost", value: Math.round(monthlyCost) },
    ],
    [adminSavings, revenueGain, monthlyCost],
  );

  return (
    <div className="max-w-4xl space-y-5">
      <PageHeader
        title="ROI Calculator"
        subtitle="Estimate the monthly return from less manual reporting and better caseload management."
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Inputs */}
        <SectionCard title="Inputs">
          <div className="space-y-5">
            <SliderField
              label="Hours/month on manual data crunching"
              value={hoursSaved}
              min={0} max={40} step={1}
              display={`${hoursSaved} hrs`}
              onChange={setHoursSaved}
            />
            <SliderField
              label="Hourly rate for admin staff"
              value={hourlyRate}
              min={10} max={75} step={1}
              display={fmtCurrency(hourlyRate)}
              onChange={setHourlyRate}
            />
            <SliderField
              label="Added sessions / clinician / month"
              value={addedSessions}
              min={0} max={6} step={0.5}
              display={`${addedSessions.toFixed(1)} sessions`}
              onChange={setAddedSessions}
            />
            <SliderField
              label="Number of clinicians"
              value={numClinicians}
              min={1} max={50} step={1}
              display={`${numClinicians} clinicians`}
              onChange={setNumClinicians}
            />

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[12px] font-semibold text-slate-600">
                  Monthly PracticeVital cost
                </label>
                <span className="text-[11px] text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">{tier.name}</span>
              </div>
              <input
                type="number"
                value={monthlyCost}
                onChange={(e) => setOverrideCost(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-[13px] text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30"
              />
              {overrideCost !== null && (
                <button
                  onClick={() => setOverrideCost(null)}
                  className="mt-1 text-[11px] text-teal-700 underline"
                >
                  Reset to auto ({fmtCurrency(autoCost)})
                </button>
              )}
            </div>
          </div>
        </SectionCard>

        {/* Results */}
        <div className="space-y-4">
          {/* ROI highlight */}
          <div className={`rounded-xl border p-5 ${roi >= 0 ? "border-emerald-200 bg-emerald-50/60" : "border-rose-200 bg-rose-50/60"}`}>
            <div className="flex items-center gap-2 mb-2">
              <TrendingUp size={15} className={roi >= 0 ? "text-emerald-600" : "text-rose-500"} />
              <span className="text-[12px] font-semibold text-slate-600 uppercase tracking-wider">Potential Monthly ROI</span>
            </div>
            <div className={`text-[36px] font-bold tabular-nums tracking-tight ${roi >= 0 ? "text-emerald-700" : "text-rose-600"}`}>
              {fmtCurrency(roi)}
            </div>
            {roi >= 0 && monthlyCost > 0 && (
              <div className="text-[12px] text-emerald-700 mt-1">
                {roiMultiple.toFixed(1)}× return on cost
              </div>
            )}
          </div>

          <SectionCard title="Before vs. after">
            <div className="space-y-3">
              <Row label="Admin time saved" value={fmtCurrency(adminSavings)} hint={`${hoursSaved}h × ${fmtCurrency(hourlyRate)}/hr`} />
              <Row label="Added session revenue" value={fmtCurrency(revenueGain)} hint={`${addedSessions} × ${numClinicians} clinicians × $${ADDED_SESSION_VALUE}`} />
              <div className="border-t border-slate-100 pt-3">
                <Row label="Total monthly benefit" value={fmtCurrency(totalBenefit)} strong />
              </div>
              <Row label="PracticeVital cost" value={`– ${fmtCurrency(monthlyCost)}`} />
              <div className="border-t border-slate-200 pt-3">
                <Row
                  label="Net monthly ROI"
                  value={fmtCurrency(roi)}
                  strong
                  color={roi >= 0 ? "emerald" : "rose"}
                />
              </div>
            </div>
          </SectionCard>
        </div>
      </div>

      {/* Chart */}
      <SectionCard title="Where the ROI comes from">
        <BreakdownBar
          data={chartData}
          xKey="name"
          series={[{ key: "value", color: "#0f766e", name: "$" }]}
          formatter={(v) => fmtCurrency(v)}
        />
      </SectionCard>
    </div>
  );
}

function SliderField({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <label className="text-[12px] font-semibold text-slate-600">{label}</label>
        <span className="text-[12px] font-semibold text-teal-700 tabular-nums bg-teal-50 px-2 py-0.5 rounded-full">
          {display}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-1.5 rounded-full appearance-none bg-slate-200 cursor-pointer"
      />
    </div>
  );
}

function Row({
  label,
  value,
  strong,
  color,
  hint,
}: {
  label: string;
  value: string;
  strong?: boolean;
  color?: "emerald" | "rose";
  hint?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <span className={`text-[13px] ${strong ? "font-semibold text-slate-800" : "text-slate-500"}`}>{label}</span>
        {hint && <div className="text-[10px] text-slate-400 mt-0.5">{hint}</div>}
      </div>
      <span
        className={`text-[13px] tabular-nums shrink-0 ${
          strong && color === "emerald"
            ? "font-bold text-emerald-700"
            : strong && color === "rose"
              ? "font-bold text-rose-600"
              : strong
                ? "font-semibold text-slate-900"
                : "text-slate-700"
        }`}
      >
        {value}
      </span>
    </div>
  );
}
