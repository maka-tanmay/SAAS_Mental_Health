"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/lib/store/AppContext";
import { SectionCard, Pill, PageHeader } from "@/components/Kpi";
import { fmtCurrency } from "@/lib/format";
import { RotateCcw, RefreshCw, Plug, Shield, SlidersHorizontal, DollarSign, Users, Plus, Trash2 } from "lucide-react";
import type { ClinicianRole, EhrProvider, Location, Team } from "@/lib/data/types";

const EHR_PROVIDERS: EhrProvider[] = [
  "SimplePractice", "TherapyNotes", "TheraNest", "PracticeQ",
  "Jane App", "TherapyAppointment", "Sessions Health", "Healthie",
];
const LOCATIONS: Location[] = ["Downtown", "Northside", "Riverside"];
const TEAMS: Team[] = ["Team Alpha", "Team Beta", "Team Gamma"];
const ROLES: ClinicianRole[] = ["Therapist", "Senior Therapist", "Clinical Supervisor"];

export default function SettingsPage() {
  const router = useRouter();
  const {
    dataset, settings,
    updateWeeklyGoal, updateRetentionSettings, updateNotesDeadline,
    setEhrProvider, setBaaSigned, addClinician, removeClinician,
    updateServiceCodeRate, resetOnboarding, syncLog, lastSyncAt, syncing, runSync,
  } = useApp();

  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState<ClinicianRole>("Therapist");
  const [newLocation, setNewLocation] = useState<Location>("Downtown");
  const [newTeam, setNewTeam] = useState<Team>("Team Alpha");
  const [newGoal, setNewGoal] = useState(24);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  async function handleSync() {
    setSyncMessage(null);
    const result = await runSync();
    if ("error" in result) setSyncMessage(result.error);
    else setSyncMessage(`Pulled ${result.newSessions} session(s) and ${result.newClients} new intake(s).`);
  }

  function handleAdd() {
    if (!newName.trim()) return;
    addClinician({ name: newName.trim(), role: newRole, location: newLocation, team: newTeam, weeklyGoal: newGoal });
    setNewName("");
  }

  const activeClinicians = dataset.clinicians.filter((c) => c.active);

  return (
    <div className="max-w-3xl space-y-5">
      <PageHeader
        title="Settings"
        subtitle="EHR connection, compliance, and KPI configuration for the practice."
      />

      {/* EHR Connection */}
      <SectionCard
        title="EHR connection"
      >
        <div className="flex items-center gap-3 mb-4">
          <div className={`h-2 w-2 rounded-full ${settings.ehrConnected ? "bg-emerald-500" : "bg-slate-300"}`} />
          <span className="text-[13px] text-slate-700 font-medium">
            {settings.ehrConnected ? `Connected · ${settings.ehrProvider}` : "Not connected"}
          </span>
          {settings.ehrConnected && <Pill tone="emerald">Active</Pill>}
        </div>

        <div className="flex gap-2 flex-wrap">
          <select
            value={settings.ehrProvider}
            onChange={(e) => setEhrProvider(e.target.value as EhrProvider, true)}
            className="rounded-lg border border-slate-200 px-3 py-2 text-[13px] text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30"
          >
            {EHR_PROVIDERS.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
          <button
            onClick={handleSync}
            disabled={syncing}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 text-white px-4 py-2 text-[13px] font-medium hover:bg-teal-800 disabled:opacity-50 transition-colors"
          >
            <RefreshCw size={13} className={syncing ? "animate-spin" : ""} />
            {syncing ? "Syncing…" : "Sync now"}
          </button>
          <button
            onClick={() => { resetOnboarding(); router.push("/onboarding"); }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 px-4 py-2 text-[13px] font-medium hover:border-teal-300 hover:text-teal-700 transition-colors"
          >
            <RotateCcw size={13} />
            Re-run wizard
          </button>
        </div>

        {syncMessage && (
          <p className="mt-3 text-[12px] text-emerald-700 bg-emerald-50 rounded-lg px-3 py-2">{syncMessage}</p>
        )}

        {lastSyncAt && (
          <p className="mt-2 text-[11px] text-slate-400">
            Last synced {new Date(lastSyncAt).toLocaleString()}
          </p>
        )}

        {syncLog.length > 0 && (
          <div className="mt-3 max-h-36 overflow-y-auto rounded-lg bg-slate-50 border border-slate-100 px-3 py-2 space-y-1.5">
            {syncLog.map((entry, i) => (
              <div key={i} className="flex items-center justify-between text-[11px] text-slate-500">
                <span>{entry.message}</span>
                <span className="text-slate-400 ml-2 shrink-0">{new Date(entry.timestamp).toLocaleTimeString()}</span>
              </div>
            ))}
          </div>
        )}

        <p className="mt-3 text-[11px] text-slate-400 leading-relaxed">
          Your EHR manages clinical documentation, scheduling, and billing. PracticeVital turns that data into
          performance insight — we sync nightly, we don&apos;t replace your EHR.
        </p>
      </SectionCard>

      {/* Compliance */}
      <SectionCard title="Compliance & security">
        <div className="flex flex-wrap gap-2 mb-4">
          <Pill tone="emerald"><Shield size={10} className="mr-1" />HIPAA Compliant</Pill>
          <Pill tone="emerald"><Shield size={10} className="mr-1" />PIPEDA Compliant</Pill>
          <Pill tone="emerald"><Shield size={10} className="mr-1" />PCI Compliant</Pill>
        </div>
        <label className="flex items-center gap-2.5 text-[13px] text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={settings.baaSigned}
            onChange={(e) => setBaaSigned(e.target.checked)}
            className="h-4 w-4 rounded accent-teal-700"
          />
          Business Associate Agreement (BAA) on file
        </label>
      </SectionCard>

      {/* KPI parameters */}
      <SectionCard title="KPI parameters">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
              Retention mode
            </label>
            <select
              value={settings.retentionMode}
              onChange={(e) =>
                updateRetentionSettings(
                  e.target.value as "sessions" | "days",
                  settings.retentionSessionThreshold,
                  settings.retentionDayThreshold,
                )
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-[13px] text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30"
            >
              <option value="sessions">By session count</option>
              <option value="days">By days since intake</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
              {settings.retentionMode === "sessions" ? "Active at session #" : "Active after (days)"}
            </label>
            <input
              type="number"
              value={settings.retentionMode === "sessions" ? settings.retentionSessionThreshold : settings.retentionDayThreshold}
              onChange={(e) =>
                settings.retentionMode === "sessions"
                  ? updateRetentionSettings("sessions", Number(e.target.value), settings.retentionDayThreshold)
                  : updateRetentionSettings("days", settings.retentionSessionThreshold, Number(e.target.value))
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-[13px] text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
              Notes deadline (days)
            </label>
            <input
              type="number"
              value={settings.notesDeadlineDays}
              onChange={(e) => updateNotesDeadline(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-[13px] text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30"
            />
          </div>
        </div>
      </SectionCard>

      {/* Service codes */}
      <SectionCard title="Service codes & rates">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="text-left text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-100">
              <th className="pb-2">Code</th>
              <th className="pb-2">Service</th>
              <th className="pb-2 text-right">Rate ($/session)</th>
            </tr>
          </thead>
          <tbody>
            {settings.serviceCodes.map((sc) => (
              <tr key={sc.code} className="border-b border-slate-50 last:border-0">
                <td className="py-2 text-slate-400 font-mono text-[12px]">{sc.code}</td>
                <td className="py-2 text-slate-700">{sc.label}</td>
                <td className="py-2 text-right">
                  <div className="flex items-center justify-end gap-1.5">
                    <span className="text-slate-400 text-[12px]">$</span>
                    <input
                      type="number"
                      value={sc.rate}
                      onChange={(e) => updateServiceCodeRate(sc.code, Number(e.target.value))}
                      className="w-20 rounded-lg border border-slate-200 px-2 py-1 text-right text-[13px] tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500/30"
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </SectionCard>

      {/* Manage clinicians */}
      <SectionCard title="Manage clinicians">
        <div className="space-y-2 mb-5 max-h-80 overflow-y-auto">
          {activeClinicians.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/60 px-4 py-3"
            >
              <div>
                <div className="text-[13px] font-medium text-slate-800">{c.name}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {c.role} · {c.team} · {c.location}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-1.5 text-[12px] text-slate-500">
                  Goal
                  <input
                    type="number"
                    value={settings.weeklyGoals[c.id] ?? c.weeklyGoal}
                    onChange={(e) => updateWeeklyGoal(c.id, Number(e.target.value))}
                    className="w-14 rounded-lg border border-slate-200 px-2 py-1 text-[12px] tabular-nums text-center focus:outline-none focus:ring-2 focus:ring-teal-500/30"
                  />
                  <span className="text-slate-400">/wk</span>
                </label>
                <button
                  onClick={() => removeClinician(c.id)}
                  className="text-slate-300 hover:text-rose-500 transition-colors"
                  title="Remove clinician"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="border-t border-slate-100 pt-4">
          <div className="text-[12px] font-semibold text-slate-600 mb-3 flex items-center gap-1.5">
            <Plus size={13} />
            Add a clinician
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-2">
            <input
              placeholder="Full name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAdd()}
              className="col-span-2 rounded-lg border border-slate-200 px-3 py-2 text-[13px] text-slate-700 bg-white placeholder:text-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
            />
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as ClinicianRole)}
              className="rounded-lg border border-slate-200 px-3 py-2 text-[13px] text-slate-700 bg-white focus:outline-none"
            >
              {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
            <select
              value={newTeam}
              onChange={(e) => setNewTeam(e.target.value as Team)}
              className="rounded-lg border border-slate-200 px-3 py-2 text-[13px] text-slate-700 bg-white focus:outline-none"
            >
              {TEAMS.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div className="flex items-center gap-3">
            <select
              value={newLocation}
              onChange={(e) => setNewLocation(e.target.value as Location)}
              className="rounded-lg border border-slate-200 px-3 py-2 text-[13px] text-slate-700 bg-white focus:outline-none"
            >
              {LOCATIONS.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
            <label className="flex items-center gap-1.5 text-[12px] text-slate-500">
              Weekly goal
              <input
                type="number"
                value={newGoal}
                onChange={(e) => setNewGoal(Number(e.target.value))}
                className="w-16 rounded-lg border border-slate-200 px-2 py-2 text-[12px] text-center focus:outline-none focus:ring-2 focus:ring-teal-500/30"
              />
              /wk
            </label>
            <button
              onClick={handleAdd}
              disabled={!newName.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 text-white px-4 py-2 text-[13px] font-medium hover:bg-teal-800 disabled:opacity-40 transition-colors"
            >
              <Plus size={13} />
              Add clinician
            </button>
          </div>
        </div>
      </SectionCard>

      <p className="text-[11px] text-slate-400">
        {settings.serviceCodes.map((sc) => `${sc.code} ${fmtCurrency(sc.rate)}`).join(" · ")}
      </p>
    </div>
  );
}
