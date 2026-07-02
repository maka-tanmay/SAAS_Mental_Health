import { Rng } from "./rng";
import type {
  Clinician,
  ClinicianRole,
  Client,
  ClientStatus,
  Location,
  PracticeDataset,
  ServiceCode,
  SessionRecord,
  SessionStatus,
  Team,
} from "./types";

// Fixed reference "today" so the dataset and its "upcoming bookings" window are stable
// across reloads instead of drifting with the real calendar.
export const CURRENT_DATE = new Date("2026-06-27T00:00:00Z");
const MONTHS_BACK = 14;
const FUTURE_WEEKS = 3;
const SEED = 84621;

const DAY_MS = 86400000;
export function addDays(d: Date, n: number): Date {
  return new Date(d.getTime() + n * DAY_MS);
}
export function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}
export function daysBetween(a: string | Date, b: string | Date): number {
  const da = typeof a === "string" ? new Date(a) : a;
  const db = typeof b === "string" ? new Date(b) : b;
  return Math.round((db.getTime() - da.getTime()) / DAY_MS);
}

export const SERVICE_CODES: ServiceCode[] = [
  { code: "90791", label: "Diagnostic Evaluation (Intake)", rate: 175 },
  { code: "90834", label: "Individual Therapy, 45 min", rate: 120 },
  { code: "90837", label: "Individual Therapy, 60 min", rate: 150 },
  { code: "90847", label: "Family Therapy", rate: 140 },
  { code: "90853", label: "Group Therapy", rate: 65 },
];

const LOCATIONS: Location[] = ["Downtown", "Northside", "Riverside"];
const TEAMS: Team[] = ["Team Alpha", "Team Beta", "Team Gamma"];

const FIRST_NAMES = [
  "Maria", "James", "Aisha", "Daniel", "Priya", "Connor", "Yuki", "Sofia",
  "Marcus", "Elena", "Tobias", "Grace", "Omar", "Lily", "Nathan", "Renee",
  "Hassan", "Claire", "Diego", "Naomi",
];
const LAST_NAMES = [
  "Alvarez", "Bennett", "Khan", "Foster", "Iyer", "Murphy", "Tanaka", "Romano",
  "Webb", "Petrova", "Reyes", "Lindqvist", "Haddad", "Chen", "Okafor", "Brooks",
  "Sato", "Dubois", "Marsh", "Patel",
];

function clinicianRoleGoal(role: ClinicianRole, rng: Rng): number {
  const base = role === "Clinical Supervisor" ? 16 : role === "Senior Therapist" ? 23 : 26;
  return base + rng.int(-2, 2);
}

function buildClinicians(rng: Rng): Clinician[] {
  const count = 16;
  const clinicians: Clinician[] = [];
  const names = new Set<string>();
  for (let i = 0; i < count; i++) {
    let name = "";
    do {
      name = `${rng.pick(FIRST_NAMES)} ${rng.pick(LAST_NAMES)}`;
    } while (names.has(name));
    names.add(name);

    const team = TEAMS[i % TEAMS.length];
    // first clinician assigned to each team becomes its Clinical Supervisor
    const isTeamLead = i < TEAMS.length;
    const role: ClinicianRole = isTeamLead
      ? "Clinical Supervisor"
      : rng.bool(0.4)
        ? "Senior Therapist"
        : "Therapist";
    const location = rng.pick(LOCATIONS);
    const startDate = isoDate(addDays(CURRENT_DATE, -rng.int(60, (MONTHS_BACK + 8) * 30)));

    clinicians.push({
      id: `cl_${i + 1}`,
      name,
      role,
      location,
      team,
      weeklyGoal: clinicianRoleGoal(role, rng),
      startDate,
      active: true,
    });
  }
  return clinicians;
}

// Indices (within the generated clinician array) given a deliberate burnout arc:
// rising cancellations / no-shows and falling utilization over the most recent quarter.
const BURNOUT_INDICES = new Set([4, 11]);
// Team Gamma is the deliberate high performer: stronger utilization + retention.
const OUTPERFORMING_TEAM: Team = "Team Gamma";

function seasonalMultiplier(date: Date): number {
  const month = date.getUTCMonth(); // 0-11
  if (month === 11) return 1.45; // December holiday dip -> more cancellations
  if (month === 6 || month === 7) return 1.25; // Jul/Aug summer dip
  return 1;
}

interface ClientPlan {
  lifespanSessions: number;
  outcome: ClientStatus;
}

function planClientLifespan(rng: Rng): ClientPlan {
  const bucket = rng.weightedPick([
    { value: "early-churn", weight: 0.15 },
    { value: "short", weight: 0.25 },
    { value: "medium", weight: 0.35 },
    { value: "long", weight: 0.25 },
  ]);
  switch (bucket) {
    case "early-churn":
      return { lifespanSessions: rng.int(1, 3), outcome: "churned" };
    case "short":
      return { lifespanSessions: rng.int(4, 12), outcome: rng.bool(0.5) ? "churned" : "discharged" };
    case "medium":
      return { lifespanSessions: rng.int(13, 30), outcome: rng.bool(0.3) ? "churned" : "discharged" };
    default:
      return { lifespanSessions: rng.int(31, 70), outcome: "active" };
  }
}

function pickSessionStatus(
  rng: Rng,
  isBurnoutClinician: boolean,
  sessionDate: Date,
  isRecentQuarter: boolean,
): SessionStatus {
  let cancelWeight = 22; // combined no-show/cancel weight out of 100
  cancelWeight *= seasonalMultiplier(sessionDate);
  if (isBurnoutClinician && isRecentQuarter) cancelWeight *= 1.9;
  const completedWeight = Math.max(100 - cancelWeight, 35);
  return rng.weightedPick([
    { value: "completed" as SessionStatus, weight: completedWeight },
    { value: "no-show" as SessionStatus, weight: cancelWeight * 0.27 },
    { value: "late-cancel" as SessionStatus, weight: cancelWeight * 0.27 },
    { value: "client-cancel" as SessionStatus, weight: cancelWeight * 0.27 },
    { value: "clinician-cancel" as SessionStatus, weight: cancelWeight * 0.19 },
  ]);
}

export function generateDataset(): PracticeDataset {
  const rng = new Rng(SEED);
  const clinicians = buildClinicians(rng);
  const datasetStart = addDays(CURRENT_DATE, -MONTHS_BACK * 30);
  const datasetEnd = addDays(CURRENT_DATE, FUTURE_WEEKS * 7);
  const recentQuarterStart = addDays(CURRENT_DATE, -90);

  const clients: Client[] = [];
  const sessions: SessionRecord[] = [];
  let clientCounter = 0;
  let sessionCounter = 0;

  // Caseload size roughly proportional to weekly goal so totals land ~280-320 clients.
  const totalGoal = clinicians.reduce((s, c) => s + c.weeklyGoal, 0);
  const targetClients = 300;

  clinicians.forEach((clinician, ci) => {
    const isBurnout = BURNOUT_INDICES.has(ci);
    const isOutperforming = clinician.team === OUTPERFORMING_TEAM;
    const clinicianStart = new Date(clinician.startDate);
    const caseloadSize = Math.max(
      8,
      Math.round((clinician.weeklyGoal / totalGoal) * targetClients),
    );

    for (let cnum = 0; cnum < caseloadSize; cnum++) {
      clientCounter++;
      const clientId = `ct_${clientCounter}`;
      const clientName = `${rng.pick(FIRST_NAMES)} ${rng.pick(LAST_NAMES)}`;

      // Intake any time between the clinician's start and ~6 weeks before "today",
      // weighted toward earlier dates so clients have had time to accumulate history.
      const earliestIntake = Math.max(datasetStart.getTime(), clinicianStart.getTime());
      const latestIntake = addDays(CURRENT_DATE, -7).getTime();
      const span = Math.max(latestIntake - earliestIntake, DAY_MS);
      const skew = Math.pow(rng.next(), 1.4); // bias toward earlier intakes
      const intakeDate = new Date(earliestIntake + skew * span);
      if (intakeDate.getTime() > latestIntake) continue;

      let plan = planClientLifespan(rng);
      if (isOutperforming && plan.outcome === "churned" && rng.bool(0.55)) {
        // Outperforming team retains clients better: convert some early churn into longer runs.
        plan = { lifespanSessions: rng.int(13, 40), outcome: rng.bool(0.5) ? "discharged" : "active" };
      }

      const individualCode = rng.bool(0.15) ? "90847" : rng.bool(0.1) ? "90853" : rng.bool(0.5) ? "90837" : "90834";

      let cursor = new Date(intakeDate);
      let lastSessionDate: Date | null = null;
      const clientSessions: SessionRecord[] = [];
      let sessionsBooked = 0;
      const maxSessions = plan.lifespanSessions;

      while (sessionsBooked < maxSessions && cursor.getTime() <= datasetEnd.getTime()) {
        const isFirst = sessionsBooked === 0;
        const code = isFirst ? "90791" : individualCode;
        const rate = SERVICE_CODES.find((s) => s.code === code)!.rate;
        const isFuture = cursor.getTime() > CURRENT_DATE.getTime();
        sessionCounter++;

        let status: SessionStatus;
        if (isFuture) {
          status = "scheduled";
        } else {
          const isRecentQuarter = cursor.getTime() >= recentQuarterStart.getTime();
          status = pickSessionStatus(rng, isBurnout, cursor, isRecentQuarter);
        }

        const completed = status === "completed";
        const revenue = completed ? rate : 0;

        let noteCompleted = false;
        let noteCompletedDate: string | undefined;
        if (completed) {
          const daysSinceSession = daysBetween(cursor, CURRENT_DATE);
          // Most notes get done quickly; a persistent small backlog feeds the compliance view,
          // worse for burnout clinicians.
          const lateProb = isBurnout ? 0.22 : 0.07;
          if (daysSinceSession > 45) {
            noteCompleted = rng.bool(0.97);
          } else {
            noteCompleted = rng.bool(1 - lateProb);
          }
          if (noteCompleted) {
            const delay = rng.weightedPick([
              { value: rng.int(0, 1), weight: 60 },
              { value: rng.int(2, 4), weight: 30 },
              { value: rng.int(5, 9), weight: 10 },
            ]);
            const completedDate = addDays(cursor, delay);
            if (completedDate.getTime() <= CURRENT_DATE.getTime()) {
              noteCompletedDate = isoDate(completedDate);
            } else {
              noteCompleted = false;
            }
          }
        }

        clientSessions.push({
          id: `sx_${sessionCounter}`,
          date: isoDate(cursor),
          clinicianId: clinician.id,
          clientId,
          status,
          serviceCode: code,
          revenue,
          noteCompleted,
          noteCompletedDate,
          hasFutureBooking: false, // backfilled below
        });

        if (completed || status === "scheduled") lastSessionDate = new Date(cursor);
        sessionsBooked++;

        // Weekly cadence with light jitter; occasional skipped week after a cancellation.
        const jitter = rng.int(-1, 1);
        const skip = !completed && status !== "scheduled" && rng.bool(0.18) ? 7 : 0;
        cursor = addDays(cursor, 7 + jitter + skip);
      }

      if (clientSessions.length === 0) continue;

      // Backfill rebook flag: a completed/attended session counts as "rebooked" if a later
      // session of any kind already exists for this client.
      for (let i = 0; i < clientSessions.length; i++) {
        const future = clientSessions
          .slice(i + 1)
          .some((s) => new Date(s.date).getTime() > new Date(clientSessions[i].date).getTime());
        clientSessions[i].hasFutureBooking = future;
      }

      let status: ClientStatus = plan.outcome;
      let endDate: string | undefined;
      const reachedFullPlan = sessionsBooked >= maxSessions;
      if (status === "active" || !reachedFullPlan) {
        // Still within dataset window without finishing their planned arc -> still active.
        status = "active";
      } else if (lastSessionDate) {
        endDate = isoDate(lastSessionDate);
      }

      clients.push({ id: clientId, name: clientName, clinicianId: clinician.id, intakeDate: isoDate(intakeDate), status, endDate });
      sessions.push(...clientSessions);
    }
  });

  sessions.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  return {
    clinicians,
    clients,
    sessions,
    serviceCodes: SERVICE_CODES,
    generatedAt: isoDate(CURRENT_DATE),
    datasetStart: isoDate(datasetStart),
    datasetEnd: isoDate(datasetEnd),
  };
}

let cached: PracticeDataset | null = null;
export function getDataset(): PracticeDataset {
  if (!cached) cached = generateDataset();
  return cached;
}
