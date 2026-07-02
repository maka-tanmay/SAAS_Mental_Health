"use client";

import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import { getDataset } from "@/lib/data/generate";
import { SERVICE_CODES } from "@/lib/data/generate";
import type {
  AppRole,
  Clinician,
  ClinicianRole,
  Client,
  EhrProvider,
  Location,
  PracticeDataset,
  PracticeSettings,
  SessionRecord,
  Team,
} from "@/lib/data/types";

export interface SyncLogEntry {
  timestamp: string;
  provider: string;
  message: string;
  newSessions: number;
  newClients: number;
}

interface DateRange {
  startDate: string;
  endDate: string;
}

interface Identity {
  role: AppRole;
  clinicianId?: string;
  team?: Team;
}

interface AppState {
  dataset: PracticeDataset;
  settings: PracticeSettings;
  identity: Identity;
  dateRange: DateRange;
}

interface AppContextValue extends AppState {
  setIdentity: (identity: Identity) => void;
  setDateRange: (range: DateRange) => void;
  updateWeeklyGoal: (clinicianId: string, goal: number) => void;
  updateRetentionSettings: (mode: PracticeSettings["retentionMode"], sessionThreshold: number, dayThreshold: number) => void;
  updateNotesDeadline: (days: number) => void;
  setEhrProvider: (provider: EhrProvider, connected: boolean) => void;
  setBaaSigned: (signed: boolean) => void;
  completeOnboarding: () => void;
  addClinician: (input: { name: string; role: ClinicianRole; location: Location; team: Team; weeklyGoal: number }) => void;
  removeClinician: (clinicianId: string) => void;
  updateServiceCodeRate: (code: string, rate: number) => void;
  resetOnboarding: () => void;
  importRecords: (sessions: SessionRecord[], clients: Client[]) => void;
  syncLog: SyncLogEntry[];
  lastSyncAt: string | null;
  syncing: boolean;
  runSync: () => Promise<{ newSessions: number; newClients: number } | { error: string }>;
}

const AppContext = createContext<AppContextValue | null>(null);

function defaultSettings(dataset: PracticeDataset): PracticeSettings {
  return {
    ehrProvider: "SimplePractice",
    ehrConnected: true,
    baaSigned: true,
    retentionMode: "sessions",
    retentionSessionThreshold: 6,
    retentionDayThreshold: 90,
    notesDeadlineDays: 3,
    serviceCodes: dataset.serviceCodes ?? SERVICE_CODES,
    weeklyGoals: {},
    onboardingComplete: true,
  };
}

function defaultRange(): DateRange {
  // Default to the trailing 30 days ending at the dataset's fixed "today".
  const dataset = getDataset();
  const end = new Date(dataset.generatedAt);
  const start = new Date(end.getTime() - 29 * 86400000);
  return { startDate: start.toISOString().slice(0, 10), endDate: end.toISOString().slice(0, 10) };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [dataset, setDataset] = useState<PracticeDataset>(() => {
    const base = getDataset();
    return { ...base, clinicians: base.clinicians.map((c) => ({ ...c })) };
  });
  const [settings, setSettings] = useState<PracticeSettings>(() => defaultSettings(dataset));
  const [identity, setIdentity] = useState<Identity>({ role: "owner" });
  const [dateRange, setDateRangeState] = useState<DateRange>(defaultRange);

  const setDateRange = useCallback((range: DateRange) => setDateRangeState(range), []);

  const updateWeeklyGoal = useCallback((clinicianId: string, goal: number) => {
    setSettings((prev) => ({ ...prev, weeklyGoals: { ...prev.weeklyGoals, [clinicianId]: goal } }));
  }, []);

  const updateRetentionSettings = useCallback(
    (mode: PracticeSettings["retentionMode"], sessionThreshold: number, dayThreshold: number) => {
      setSettings((prev) => ({
        ...prev,
        retentionMode: mode,
        retentionSessionThreshold: sessionThreshold,
        retentionDayThreshold: dayThreshold,
      }));
    },
    [],
  );

  const updateNotesDeadline = useCallback((days: number) => {
    setSettings((prev) => ({ ...prev, notesDeadlineDays: days }));
  }, []);

  const setEhrProvider = useCallback((provider: EhrProvider, connected: boolean) => {
    setSettings((prev) => ({ ...prev, ehrProvider: provider, ehrConnected: connected }));
  }, []);

  const setBaaSigned = useCallback((signed: boolean) => {
    setSettings((prev) => ({ ...prev, baaSigned: signed }));
  }, []);

  const completeOnboarding = useCallback(() => {
    setSettings((prev) => ({ ...prev, onboardingComplete: true }));
  }, []);

  const resetOnboarding = useCallback(() => {
    setSettings((prev) => ({ ...prev, onboardingComplete: false }));
  }, []);

  const addClinician = useCallback(
    (input: { name: string; role: ClinicianRole; location: Location; team: Team; weeklyGoal: number }) => {
      setDataset((prev) => {
        const id = `cl_new_${prev.clinicians.length + 1}_${Date.now()}`;
        const newClinician: Clinician = {
          id,
          name: input.name,
          role: input.role,
          location: input.location,
          team: input.team,
          weeklyGoal: input.weeklyGoal,
          startDate: new Date().toISOString().slice(0, 10),
          active: true,
        };
        return { ...prev, clinicians: [...prev.clinicians, newClinician] };
      });
    },
    [],
  );

  const removeClinician = useCallback((clinicianId: string) => {
    setDataset((prev) => ({
      ...prev,
      clinicians: prev.clinicians.map((c) => (c.id === clinicianId ? { ...c, active: false } : c)),
    }));
  }, []);

  const updateServiceCodeRate = useCallback((code: string, rate: number) => {
    setSettings((prev) => ({
      ...prev,
      serviceCodes: prev.serviceCodes.map((sc) => (sc.code === code ? { ...sc, rate } : sc)),
    }));
  }, []);

  const importRecords = useCallback((sessions: SessionRecord[], clients: Client[]) => {
    setDataset((prev) => ({
      ...prev,
      sessions: [...prev.sessions, ...sessions],
      clients: [...prev.clients, ...clients],
    }));
  }, []);

  const [syncLog, setSyncLog] = useState<SyncLogEntry[]>([]);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  const runSync = useCallback(async () => {
    setSyncing(true);
    try {
      const clinicianIds = dataset.clinicians.filter((c) => c.active).map((c) => c.id);
      const clientsByClinician: Record<string, string[]> = {};
      for (const c of dataset.clients) {
        if (c.status !== "active") continue;
        if (!clientsByClinician[c.clinicianId]) clientsByClinician[c.clinicianId] = [];
        clientsByClinician[c.clinicianId].push(c.id);
      }
      const res = await fetch("/api/ehr/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clinicianIds, clientsByClinician, today: getDataset().generatedAt }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "Sync failed" }));
        return { error: err.error ?? "Sync failed" };
      }
      const data = await res.json();
      importRecords(data.newSessions, data.newClients);
      setSyncLog(data.log);
      setLastSyncAt(data.syncedAt);
      return { newSessions: data.newSessions.length, newClients: data.newClients.length };
    } finally {
      setSyncing(false);
    }
  }, [dataset, importRecords]);

  const value = useMemo<AppContextValue>(
    () => ({
      dataset,
      settings,
      identity,
      dateRange,
      setIdentity,
      setDateRange,
      updateWeeklyGoal,
      updateRetentionSettings,
      updateNotesDeadline,
      setEhrProvider,
      setBaaSigned,
      completeOnboarding,
      addClinician,
      removeClinician,
      updateServiceCodeRate,
      resetOnboarding,
      importRecords,
      syncLog,
      lastSyncAt,
      syncing,
      runSync,
    }),
    [
      dataset,
      settings,
      identity,
      dateRange,
      syncLog,
      lastSyncAt,
      syncing,
      runSync,
      importRecords,
      setDateRange,
      updateWeeklyGoal,
      updateRetentionSettings,
      updateNotesDeadline,
      setEhrProvider,
      setBaaSigned,
      completeOnboarding,
      addClinician,
      removeClinician,
      updateServiceCodeRate,
      resetOnboarding,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}

// Returns the clinician ids the current identity is allowed to see.
export function visibleClinicianIds(state: AppState): string[] | undefined {
  const { identity, dataset } = state;
  if (identity.role === "owner") return undefined; // all
  if (identity.role === "clinician" && identity.clinicianId) return [identity.clinicianId];
  if (identity.role === "supervisor" && identity.team) {
    return dataset.clinicians.filter((c) => c.team === identity.team).map((c) => c.id);
  }
  return undefined;
}
