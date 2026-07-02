"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Bar,
  BarChart,
  Legend,
  Area,
  AreaChart,
} from "recharts";

const AXIS_STYLE = { fontSize: 11, fill: "#94a3b8" };

const TOOLTIP_STYLE = {
  fontSize: 12,
  borderRadius: 10,
  border: "1px solid #e2e8f0",
  boxShadow: "0 4px 12px rgba(0,0,0,0.06)",
  padding: "8px 12px",
};

export function TrendLine({
  data,
  xKey,
  series,
  height = 240,
  formatter,
  filled = false,
}: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: any[];
  xKey: string;
  series: { key: string; color: string; name: string }[];
  height?: number;
  formatter?: (v: number) => string;
  filled?: boolean;
}) {
  if (filled && series.length === 1) {
    return (
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={`fill-${series[0].key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={series[0].color} stopOpacity={0.12} />
              <stop offset="100%" stopColor={series[0].color} stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
          <XAxis dataKey={xKey} tick={AXIS_STYLE} axisLine={false} tickLine={false} interval="preserveStartEnd" />
          <YAxis tick={AXIS_STYLE} axisLine={false} tickLine={false} width={44} tickFormatter={formatter} />
          <Tooltip
            formatter={(v) => (formatter ? formatter(Number(v)) : String(v))}
            contentStyle={TOOLTIP_STYLE}
            cursor={{ stroke: "#e2e8f0", strokeWidth: 1 }}
          />
          <Area
            type="monotone"
            dataKey={series[0].key}
            name={series[0].name}
            stroke={series[0].color}
            strokeWidth={2}
            fill={`url(#fill-${series[0].key})`}
            dot={false}
            activeDot={{ r: 4, strokeWidth: 0 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
        <XAxis dataKey={xKey} tick={AXIS_STYLE} axisLine={false} tickLine={false} interval="preserveStartEnd" />
        <YAxis tick={AXIS_STYLE} axisLine={false} tickLine={false} width={44} tickFormatter={formatter} />
        <Tooltip
          formatter={(v) => (formatter ? formatter(Number(v)) : String(v))}
          contentStyle={TOOLTIP_STYLE}
          cursor={{ stroke: "#e2e8f0", strokeWidth: 1 }}
        />
        {series.length > 1 && <Legend wrapperStyle={{ fontSize: 11, color: "#64748b" }} />}
        {series.map((s) => (
          <Line
            key={s.key}
            type="monotone"
            dataKey={s.key}
            name={s.name}
            stroke={s.color}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4, strokeWidth: 0 }}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}

export function BreakdownBar({
  data,
  xKey,
  series,
  height = 220,
  stacked = false,
  formatter,
}: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: any[];
  xKey: string;
  series: { key: string; color: string; name: string }[];
  height?: number;
  stacked?: boolean;
  formatter?: (v: number) => string;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: 0 }} barSize={series.length > 1 ? undefined : 28}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
        <XAxis dataKey={xKey} tick={AXIS_STYLE} axisLine={false} tickLine={false} />
        <YAxis tick={AXIS_STYLE} axisLine={false} tickLine={false} width={40} tickFormatter={formatter} />
        <Tooltip
          contentStyle={TOOLTIP_STYLE}
          formatter={(v) => (formatter ? formatter(Number(v)) : String(v))}
          cursor={{ fill: "#f8fafc" }}
        />
        {series.length > 1 && <Legend wrapperStyle={{ fontSize: 11, color: "#64748b" }} />}
        {series.map((s) => (
          <Bar
            key={s.key}
            dataKey={s.key}
            name={s.name}
            fill={s.color}
            stackId={stacked ? "a" : undefined}
            radius={stacked ? [0, 0, 0, 0] : [4, 4, 0, 0]}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
