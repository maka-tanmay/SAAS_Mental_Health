import { CURRENT_DATE, daysBetween } from "./generate";
import { computeKpis, shiftPeriod } from "./kpi";
import type { PracticeDataset, PracticeSettings } from "./types";

export interface ClinicianRisk {
  clinicianId: string;
  clinicianName: string;
  severity: "high" | "medium";
  reasons: string[];
}

export interface ClientRisk {
  clientId: string;
  clientName: string;
  clinicianId: string;
  clinicianName: string;
  severity: "high" | "medium";
  reason: string;
}

const RECENT_DAYS = 30;

// Flags clinicians whose utilization/cancellation is notably worse than the practice-wide
// peer average (not a fixed absolute bar) — this dataset's normal baseline utilization runs
// low, so an absolute cutoff would flag almost everyone and the panel would stop meaning anything.
export function computeClinicianRisks(
  dataset: PracticeDataset,
  settings: PracticeSettings,
  clinicianIds: string[],
): ClinicianRisk[] {
  const end = dataset.generatedAt;
  const start = new Date(new Date(end).getTime() - (RECENT_DAYS - 1) * 86400000).toISOString().slice(0, 10);
  const prior = shiftPeriod(start, end);

  const allActiveIds = dataset.clinicians.filter((c) => c.active).map((c) => c.id);
  const stats = new Map<string, { utilization: number; cancellation: number; priorUtilization: number; overdue: number }>();
  for (const id of allActiveIds) {
    const cur = computeKpis(dataset, settings, { clinicianIds: [id], startDate: start, endDate: end });
    const pri = computeKpis(dataset, settings, { clinicianIds: [id], ...prior });
    stats.set(id, { utilization: cur.utilizationRate, cancellation: cur.cancellationRate, priorUtilization: pri.utilizationRate, overdue: cur.overdueNotesCount });
  }
  const values = Array.from(stats.values());
  const avgUtilization = values.reduce((s, v) => s + v.utilization, 0) / Math.max(values.length, 1);
  const avgCancellation = values.reduce((s, v) => s + v.cancellation, 0) / Math.max(values.length, 1);

  const risks: ClinicianRisk[] = [];
  for (const id of clinicianIds) {
    const clinician = dataset.clinicians.find((c) => c.id === id);
    const stat = stats.get(id);
    if (!clinician || !clinician.active || !stat) continue;

    const reasons: string[] = [];
    const utilizationDrop = stat.priorUtilization - stat.utilization;
    if (stat.utilization < avgUtilization * 0.65) {
      reasons.push(`Utilization at ${(stat.utilization * 100).toFixed(0)}%, well below the ${(avgUtilization * 100).toFixed(0)}% practice average`);
    } else if (utilizationDrop > 0.12) {
      reasons.push(`Utilization down ${(utilizationDrop * 100).toFixed(0)} pts vs. prior 30 days`);
    }

    if (stat.cancellation > avgCancellation * 1.5 && stat.cancellation > 0.2) {
      reasons.push(`Cancellation rate at ${(stat.cancellation * 100).toFixed(0)}%, vs. ${(avgCancellation * 100).toFixed(0)}% practice average`);
    }

    if (stat.overdue >= 8) reasons.push(`${stat.overdue} overdue clinical notes`);

    if (reasons.length === 0) continue;
    const severity: "high" | "medium" = reasons.length >= 2 || stat.utilization < avgUtilization * 0.45 ? "high" : "medium";
    risks.push({ clinicianId: id, clinicianName: clinician.name, severity, reasons });
  }

  return risks.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === "high" ? -1 : 1));
}

export function computeClientRisks(dataset: PracticeDataset, clinicianIds: string[]): ClientRisk[] {
  const idSet = new Set(clinicianIds);
  const clinicianById = new Map(dataset.clinicians.map((c) => [c.id, c]));
  const risks: ClientRisk[] = [];

  for (const client of dataset.clients) {
    if (client.status !== "active" || !idSet.has(client.clinicianId)) continue;
    const clinician = clinicianById.get(client.clinicianId);
    if (!clinician) continue;

    const sessions = dataset.sessions
      .filter((s) => s.clientId === client.id && s.status !== "scheduled")
      .sort((a, b) => (a.date < b.date ? -1 : 1));
    if (sessions.length === 0) continue;
    const last = sessions[sessions.length - 1];
    const daysSinceLast = daysBetween(last.date, CURRENT_DATE);

    if (daysSinceLast > 21) {
      risks.push({
        clientId: client.id,
        clientName: client.name,
        clinicianId: client.clinicianId,
        clinicianName: clinician.name,
        severity: daysSinceLast > 35 ? "high" : "medium",
        reason: `No session in ${daysSinceLast} days, still marked active`,
      });
      continue;
    }

    const lastThree = sessions.slice(-3);
    const cancelCount = lastThree.filter((s) => s.status !== "completed").length;
    if (cancelCount >= 2) {
      risks.push({
        clientId: client.id,
        clientName: client.name,
        clinicianId: client.clinicianId,
        clinicianName: clinician.name,
        severity: cancelCount === 3 ? "high" : "medium",
        reason: `${cancelCount} of last ${lastThree.length} sessions cancelled or missed`,
      });
    }
  }

  return risks.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === "high" ? -1 : 1));
}
