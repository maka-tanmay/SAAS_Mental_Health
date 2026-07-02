export type ClinicianRole = "Therapist" | "Senior Therapist" | "Clinical Supervisor";

export type Location = "Downtown" | "Northside" | "Riverside";

export type Team = "Team Alpha" | "Team Beta" | "Team Gamma";

export interface Clinician {
  id: string;
  name: string;
  role: ClinicianRole;
  location: Location;
  team: Team;
  weeklyGoal: number; // sessions/week target
  startDate: string; // ISO date, when they joined the practice
  active: boolean;
}

export type ClientStatus = "active" | "discharged" | "churned";

export interface Client {
  id: string;
  name: string;
  clinicianId: string;
  intakeDate: string; // ISO date
  status: ClientStatus;
  endDate?: string; // discharge/churn date if applicable
}

export type SessionStatus =
  | "completed"
  | "no-show"
  | "late-cancel"
  | "client-cancel"
  | "clinician-cancel"
  | "scheduled"; // future session, not yet occurred

export interface ServiceCode {
  code: string;
  label: string;
  rate: number;
}

export interface SessionRecord {
  id: string;
  date: string; // ISO date
  clinicianId: string;
  clientId: string;
  status: SessionStatus;
  serviceCode: string;
  revenue: number; // 0 unless completed
  noteCompleted: boolean;
  noteCompletedDate?: string; // ISO date, undefined if not completed
  hasFutureBooking: boolean; // rebook flag - precomputed at generation time
}

export interface PracticeDataset {
  clinicians: Clinician[];
  clients: Client[];
  sessions: SessionRecord[];
  serviceCodes: ServiceCode[];
  generatedAt: string;
  datasetStart: string;
  datasetEnd: string;
}

export type EhrProvider =
  | "SimplePractice"
  | "TherapyNotes"
  | "TheraNest"
  | "PracticeQ"
  | "Jane App"
  | "TherapyAppointment"
  | "Sessions Health"
  | "Healthie";

export type RetentionMode = "sessions" | "days";

export interface PracticeSettings {
  ehrProvider: EhrProvider;
  ehrConnected: boolean;
  baaSigned: boolean;
  retentionMode: RetentionMode;
  retentionSessionThreshold: number; // e.g. still active at session 6
  retentionDayThreshold: number; // e.g. active 90 days post-intake
  notesDeadlineDays: number; // notes must be completed within N days
  serviceCodes: ServiceCode[];
  weeklyGoals: Record<string, number>; // clinicianId -> weekly goal override
  onboardingComplete: boolean;
}

export type AppRole = "owner" | "supervisor" | "clinician";

export interface Session_ {
  role: AppRole;
  clinicianId?: string; // for clinician role
  team?: Team; // for supervisor role
}
