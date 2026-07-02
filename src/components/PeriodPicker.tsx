"use client";

import { CalendarDays } from "lucide-react";
import { useApp } from "@/lib/store/AppContext";
import { getDataset } from "@/lib/data/generate";

const PRESETS = [
  { label: "30d", days: 30 },
  { label: "90d", days: 90 },
  { label: "1yr", days: 365 },
];

export default function PeriodPicker() {
  const { dateRange, setDateRange } = useApp();

  function applyPreset(days: number) {
    const dataset = getDataset();
    const end = new Date(dataset.generatedAt);
    const start = new Date(end.getTime() - (days - 1) * 86400000);
    setDateRange({ startDate: start.toISOString().slice(0, 10), endDate: end.toISOString().slice(0, 10) });
  }

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <div className="flex items-center rounded-lg border border-slate-200 bg-white overflow-hidden divide-x divide-slate-200">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            onClick={() => applyPreset(p.days)}
            className="px-3 py-1.5 text-[12px] font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[12px] text-slate-500">
        <CalendarDays size={13} className="text-slate-400 shrink-0" />
        <input
          type="date"
          value={dateRange.startDate}
          onChange={(e) => setDateRange({ ...dateRange, startDate: e.target.value })}
          className="text-[12px] text-slate-700 bg-transparent focus:outline-none"
        />
        <span className="text-slate-300 mx-0.5">–</span>
        <input
          type="date"
          value={dateRange.endDate}
          onChange={(e) => setDateRange({ ...dateRange, endDate: e.target.value })}
          className="text-[12px] text-slate-700 bg-transparent focus:outline-none"
        />
      </div>
    </div>
  );
}
