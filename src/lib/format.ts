export function fmtPct(v: number, decimals = 1): string {
  return `${(v * 100).toFixed(decimals)}%`;
}

export function fmtNum(v: number, decimals = 0): string {
  return v.toLocaleString("en-US", { maximumFractionDigits: decimals, minimumFractionDigits: decimals });
}

export function fmtCurrency(v: number, decimals = 0): string {
  return v.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: decimals, minimumFractionDigits: decimals });
}

export function fmtDate(d: string): string {
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function deltaLabel(current: number, prior: number, isPercentPoint = false): { delta: number; pct: number; up: boolean } {
  const delta = current - prior;
  const pct = prior !== 0 ? delta / Math.abs(prior) : current > 0 ? 1 : 0;
  return { delta, pct, up: delta >= 0 };
}
