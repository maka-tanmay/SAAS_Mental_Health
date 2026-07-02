import { SERVICE_CODES } from "@/lib/data/generate";
import type { Client, SessionRecord, SessionStatus } from "@/lib/data/types";

const FIRST_NAMES = ["Jordan", "Avery", "Casey", "Riley", "Morgan", "Quinn", "Sasha", "Logan"];
const LAST_NAMES = ["Ellis", "Hartman", "Cruz", "Bishop", "Nakamura", "Voss", "Kerr", "Delgado"];

function rand(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(arr: T[]): T {
  return arr[rand(0, arr.length - 1)];
}

function weightedStatus(): SessionStatus {
  const r = Math.random();
  if (r < 0.78) return "completed";
  if (r < 0.85) return "no-show";
  if (r < 0.91) return "late-cancel";
  if (r < 0.96) return "client-cancel";
  return "clinician-cancel";
}

export interface SyncInput {
  clinicianIds: string[];
  clientsByClinician: Record<string, string[]>;
  today: string; // ISO date the synced records should be dated
}

export interface SyncOutput {
  newSessions: SessionRecord[];
  newClients: Client[];
}

let counter = 0;

// Simulates a nightly/manual EHR pull: a handful of just-finished sessions land for a
// few clinicians, occasionally including a brand-new intake that hasn't hit our roster yet.
export function generateSyncBatch(input: SyncInput): SyncOutput {
  const newSessions: SessionRecord[] = [];
  const newClients: Client[] = [];
  const batchSize = rand(2, 5);

  for (let i = 0; i < batchSize; i++) {
    if (input.clinicianIds.length === 0) break;
    const clinicianId = pick(input.clinicianIds);
    const existingClients = input.clientsByClinician[clinicianId] ?? [];
    const isNewIntake = existingClients.length === 0 || Math.random() < 0.12;

    counter++;
    let clientId: string;
    let code = pick(["90834", "90837", "90847", "90853"]);

    if (isNewIntake) {
      clientId = `ct_sync_${Date.now()}_${counter}`;
      newClients.push({
        id: clientId,
        name: `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`,
        clinicianId,
        intakeDate: input.today,
        status: "active",
      });
      code = "90791";
    } else {
      clientId = pick(existingClients);
    }

    const status = isNewIntake ? "completed" : weightedStatus();
    const rate = SERVICE_CODES.find((s) => s.code === code)!.rate;
    newSessions.push({
      id: `sx_sync_${Date.now()}_${counter}`,
      date: input.today,
      clinicianId,
      clientId,
      status,
      serviceCode: code,
      revenue: status === "completed" ? rate : 0,
      noteCompleted: false, // just synced — the clinician hasn't written it up yet
      hasFutureBooking: false,
    });
  }

  return { newSessions, newClients };
}
