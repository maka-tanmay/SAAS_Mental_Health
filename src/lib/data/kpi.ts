import { CURRENT_DATE, daysBetween } from "./generate";
import type {
  Clinician,
  Client,
  PracticeDataset,
  PracticeSettings,
  SessionRecord,
} from "./types";

export interface KpiFilters {
  clinicianIds?: string[]; // undefined = all active clinicians
  startDate: string;
  endDate: string;
}

export interface CancellationBreakdown {
  noShow: number;
  lateCancel: number;
  clientCancel: number;
  clinicianCancel: number;
}

export interface OverdueNote {
  sessionId: string;
  clinicianId: string;
  clinicianName: string;
  clientId: string;
  clientName: string;
  sessionDate: string;
  daysOverdue: number;
}

export interface KpiResult {
  completedSessions: number;
  totalScheduled: number;
  avgWeeklySessions: number;
  utilizationRate: number; // 0-1
  clientRetentionRate: number; // 0-1
  clientChurnRate: number; // 0-1
  avgSessionsPerClient: number;
  cancellationRate: number; // 0-1
  cancellationBreakdown: CancellationBreakdown;
  rebookRate: number; // 0-1
  sessionRevenue: number;
  avgRevenuePerSession: number;
  totalIntakes: number;
  totalNewIntakes: number;
  upcomingWeeklyBookings: number;
  overdueNotesCount: number;
  overdueNotes: OverdueNote[];
  uniqueClients: number;
}

function weeksInRange(start: string, end: string): number {
  const days = Math.max(daysBetween(start, end) + 1, 1);
  return days / 7;
}

function activeClinicians(dataset: PracticeDataset, filters: KpiFilters): Clinician[] {
  const ids = filters.clinicianIds;
  return dataset.clinicians.filter((c) => c.active && (!ids || ids.includes(c.id)));
}

function inRange(date: string, start: string, end: string): boolean {
  return date >= start && date <= end;
}

export function computeKpis(
  dataset: PracticeDataset,
  settings: PracticeSettings,
  filters: KpiFilters,
): KpiResult {
  const clinicians = activeClinicians(dataset, filters);
  const clinicianIdSet = new Set(clinicians.map((c) => c.id));
  const clinicianById = new Map(dataset.clinicians.map((c) => [c.id, c]));
  const clientById = new Map(dataset.clients.map((c) => [c.id, c]));

  const sessionsInScope = dataset.sessions.filter((s) => clinicianIdSet.has(s.clinicianId));
  const sessionsInRange = sessionsInScope.filter(
    (s) => inRange(s.date, filters.startDate, filters.endDate) && s.status !== "scheduled",
  );

  const completed = sessionsInRange.filter((s) => s.status === "completed");
  const noShow = sessionsInRange.filter((s) => s.status === "no-show");
  const lateCancel = sessionsInRange.filter((s) => s.status === "late-cancel");
  const clientCancel = sessionsInRange.filter((s) => s.status === "client-cancel");
  const clinicianCancel = sessionsInRange.filter((s) => s.status === "clinician-cancel");
  const cancelledTotal = noShow.length + lateCancel.length + clientCancel.length + clinicianCancel.length;
  const totalScheduled = sessionsInRange.length;

  const weeks = weeksInRange(filters.startDate, filters.endDate);
  const goalPerWeek = clinicians.reduce(
    (sum, c) => sum + (settings.weeklyGoals[c.id] ?? c.weeklyGoal),
    0,
  );
  const utilizationRate = goalPerWeek > 0 ? completed.length / (goalPerWeek * weeks) : 0;
  const avgWeeklySessions = weeks > 0 ? completed.length / weeks : 0;

  const sessionRevenue = completed.reduce((sum, s) => sum + s.revenue, 0);
  const avgRevenuePerSession = completed.length > 0 ? sessionRevenue / completed.length : 0;

  const uniqueClientIds = new Set(completed.map((s) => s.clientId));
  const avgSessionsPerClient = uniqueClientIds.size > 0 ? completed.length / uniqueClientIds.size : 0;

  const rebookEligible = completed.length;
  const rebooked = completed.filter((s) => s.hasFutureBooking).length;
  const rebookRate = rebookEligible > 0 ? rebooked / rebookEligible : 0;

  // Retention: among clients whose intake happened far enough in the past to have had a
  // fair chance to hit the threshold, what fraction are still active / passed the bar.
  const clientsInScope = dataset.clients.filter((c) => clinicianIdSet.has(c.clinicianId));
  let retentionEligible = 0;
  let retained = 0;
  for (const client of clientsInScope) {
    const clientSessions = dataset.sessions.filter(
      (s) => s.clientId === client.id && s.status !== "scheduled",
    );
    const completedCount = clientSessions.filter((s) => s.status === "completed").length;
    if (settings.retentionMode === "sessions") {
      if (completedCount < settings.retentionSessionThreshold && client.status === "active") continue; // not enough time yet
      retentionEligible++;
      if (completedCount >= settings.retentionSessionThreshold) retained++;
    } else {
      const daysSinceIntake = daysBetween(client.intakeDate, CURRENT_DATE);
      if (daysSinceIntake < settings.retentionDayThreshold) continue; // not enough time yet
      retentionEligible++;
      const stillEngaged =
        client.status === "active" ||
        (client.endDate && daysBetween(client.intakeDate, client.endDate) >= settings.retentionDayThreshold);
      if (stillEngaged) retained++;
    }
  }
  const clientRetentionRate = retentionEligible > 0 ? retained / retentionEligible : 0;
  const clientChurnRate = retentionEligible > 0 ? 1 - clientRetentionRate : 0;

  const intakeSessions = sessionsInRange.filter(
    (s) => s.serviceCode === "90791" && s.status === "completed",
  );
  const totalIntakes = intakeSessions.length;
  const totalNewIntakes = clientsInScope.filter((c) =>
    inRange(c.intakeDate, filters.startDate, filters.endDate),
  ).length;

  const upcomingStart = new Date(CURRENT_DATE);
  const upcomingEnd = new Date(CURRENT_DATE.getTime() + 7 * 86400000);
  const upcomingWeeklyBookings = dataset.sessions.filter(
    (s) =>
      clinicianIdSet.has(s.clinicianId) &&
      s.status === "scheduled" &&
      new Date(s.date).getTime() >= upcomingStart.getTime() &&
      new Date(s.date).getTime() <= upcomingEnd.getTime(),
  ).length;

  const overdueNotes: OverdueNote[] = [];
  for (const s of sessionsInScope) {
    if (s.status !== "completed" || s.noteCompleted) continue;
    const overdueDays = daysBetween(s.date, CURRENT_DATE) - settings.notesDeadlineDays;
    if (overdueDays > 0) {
      const clinician = clinicianById.get(s.clinicianId);
      const client = clientById.get(s.clientId);
      overdueNotes.push({
        sessionId: s.id,
        clinicianId: s.clinicianId,
        clinicianName: clinician?.name ?? "Unknown",
        clientId: s.clientId,
        clientName: client?.name ?? "Unknown",
        sessionDate: s.date,
        daysOverdue: overdueDays,
      });
    }
  }
  overdueNotes.sort((a, b) => b.daysOverdue - a.daysOverdue);

  return {
    completedSessions: completed.length,
    totalScheduled,
    avgWeeklySessions,
    utilizationRate,
    clientRetentionRate,
    clientChurnRate,
    avgSessionsPerClient,
    cancellationRate: totalScheduled > 0 ? cancelledTotal / totalScheduled : 0,
    cancellationBreakdown: {
      noShow: noShow.length,
      lateCancel: lateCancel.length,
      clientCancel: clientCancel.length,
      clinicianCancel: clinicianCancel.length,
    },
    rebookRate,
    sessionRevenue,
    avgRevenuePerSession,
    totalIntakes,
    totalNewIntakes,
    upcomingWeeklyBookings,
    overdueNotesCount: overdueNotes.length,
    overdueNotes,
    uniqueClients: uniqueClientIds.size,
  };
}

export function shiftPeriod(startDate: string, endDate: string): { startDate: string; endDate: string } {
  const days = daysBetween(startDate, endDate) + 1;
  const newEnd = new Date(new Date(startDate).getTime() - 86400000);
  const newStart = new Date(newEnd.getTime() - (days - 1) * 86400000);
  return { startDate: newStart.toISOString().slice(0, 10), endDate: newEnd.toISOString().slice(0, 10) };
}

export interface MonthlyTrendPoint {
  month: string; // YYYY-MM
  label: string;
  completedSessions: number;
  revenue: number;
  cancellationRate: number;
  utilizationRate: number;
  retentionRate: number;
}

export function monthlyTrend(
  dataset: PracticeDataset,
  settings: PracticeSettings,
  filters: Omit<KpiFilters, "startDate" | "endDate">,
  monthsBack: number,
): MonthlyTrendPoint[] {
  const points: MonthlyTrendPoint[] = [];
  const now = CURRENT_DATE;
  for (let i = monthsBack - 1; i >= 0; i--) {
    const ref = new Date(now.getFullYear(), now.getUTCMonth() - i, 1);
    const start = new Date(ref.getFullYear(), ref.getMonth(), 1);
    const end = new Date(ref.getFullYear(), ref.getMonth() + 1, 0);
    const startStr = start.toISOString().slice(0, 10);
    const endStr = end.toISOString().slice(0, 10);
    const result = computeKpis(dataset, settings, { ...filters, startDate: startStr, endDate: endStr });
    points.push({
      month: startStr.slice(0, 7),
      label: start.toLocaleDateString("en-US", { month: "short", year: "2-digit" }),
      completedSessions: result.completedSessions,
      revenue: result.sessionRevenue,
      cancellationRate: result.cancellationRate,
      utilizationRate: result.utilizationRate,
      retentionRate: result.clientRetentionRate,
    });
  }
  return points;
}

const SESSION_MILESTONES = [1, 3, 6, 10, 15, 20];
const DAY_MILESTONES = [30, 60, 90, 180];

export interface RetentionCurvePoint {
  milestone: number;
  label: string;
  eligible: number;
  retained: number;
  rate: number;
}

export interface RetentionCurve {
  bySession: RetentionCurvePoint[];
  byDay: RetentionCurvePoint[];
  dropOffMilestone: { type: "session" | "day"; milestone: number } | null;
}

export function computeRetentionCurve(
  dataset: PracticeDataset,
  clinicianIds: string[] | undefined,
): RetentionCurve {
  const idSet = clinicianIds ? new Set(clinicianIds) : null;
  const clients = dataset.clients.filter((c) => !idSet || idSet.has(c.clinicianId));
  const sessionsByClient = new Map<string, SessionRecord[]>();
  for (const s of dataset.sessions) {
    if (s.status === "scheduled") continue;
    if (idSet && !idSet.has(s.clinicianId)) continue;
    if (!sessionsByClient.has(s.clientId)) sessionsByClient.set(s.clientId, []);
    sessionsByClient.get(s.clientId)!.push(s);
  }

  const bySession: RetentionCurvePoint[] = SESSION_MILESTONES.map((milestone) => {
    let eligible = 0;
    let retained = 0;
    for (const client of clients) {
      const completedCount = (sessionsByClient.get(client.id) ?? []).filter((s) => s.status === "completed").length;
      const totalAttempted = (sessionsByClient.get(client.id) ?? []).length;
      // Eligible if they've had at least `milestone` scheduled opportunities, or already churned/discharged
      // (so we know their full arc regardless of how short it was).
      if (totalAttempted < milestone && client.status === "active") continue;
      eligible++;
      if (completedCount >= milestone) retained++;
    }
    return {
      milestone,
      label: `Session ${milestone}`,
      eligible,
      retained,
      rate: eligible > 0 ? retained / eligible : 0,
    };
  });

  const byDay: RetentionCurvePoint[] = DAY_MILESTONES.map((milestone) => {
    let eligible = 0;
    let retained = 0;
    for (const client of clients) {
      const daysSinceIntake = daysBetween(client.intakeDate, CURRENT_DATE);
      if (daysSinceIntake < milestone) continue;
      eligible++;
      const stillEngaged =
        client.status === "active" ||
        (client.endDate && daysBetween(client.intakeDate, client.endDate) >= milestone);
      if (stillEngaged) retained++;
    }
    return {
      milestone,
      label: `Day ${milestone}`,
      eligible,
      retained,
      rate: eligible > 0 ? retained / eligible : 0,
    };
  });

  let dropOffMilestone: RetentionCurve["dropOffMilestone"] = null;
  let maxDrop = -Infinity;
  for (let i = 1; i < bySession.length; i++) {
    const drop = bySession[i - 1].rate - bySession[i].rate;
    if (drop > maxDrop) {
      maxDrop = drop;
      dropOffMilestone = { type: "session", milestone: bySession[i].milestone };
    }
  }
  for (let i = 1; i < byDay.length; i++) {
    const drop = byDay[i - 1].rate - byDay[i].rate;
    if (drop > maxDrop) {
      maxDrop = drop;
      dropOffMilestone = { type: "day", milestone: byDay[i].milestone };
    }
  }

  return { bySession, byDay, dropOffMilestone };
}
