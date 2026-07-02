"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/lib/store/AppContext";
import { ShieldCheck, Users, BarChart3 } from "lucide-react";
import type { Team } from "@/lib/data/types";

const TEAMS: Team[] = ["Team Alpha", "Team Beta", "Team Gamma"];

const ROLES = [
  {
    key: "owner" as const,
    label: "Owner / Admin",
    description: "Full visibility across every clinician, team, and location.",
    icon: BarChart3,
  },
  {
    key: "supervisor" as const,
    label: "Supervisor",
    description: "See your assigned team's metrics and caseloads only.",
    icon: Users,
  },
  {
    key: "clinician" as const,
    label: "Clinician",
    description: "View your own personal metrics, caseload, and notes.",
    icon: ShieldCheck,
  },
];

export default function LoginPage() {
  const router = useRouter();
  const { dataset, setIdentity } = useApp();
  const [tab, setTab] = useState<"owner" | "supervisor" | "clinician">("owner");
  const [team, setTeam] = useState<Team>(TEAMS[0]);
  const [clinicianId, setClinicianId] = useState(dataset.clinicians[0]?.id ?? "");

  const activeClinicians = dataset.clinicians
    .filter((c) => c.active)
    .sort((a, b) => a.name.localeCompare(b.name));

  function enter() {
    if (tab === "owner") setIdentity({ role: "owner" });
    if (tab === "supervisor") setIdentity({ role: "supervisor", team });
    if (tab === "clinician") setIdentity({ role: "clinician", clinicianId });
    router.push("/dashboard");
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-[420px]">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2.5 justify-center mb-3">
            <div className="h-9 w-9 rounded-xl bg-teal-700 flex items-center justify-center">
              <span className="text-white text-sm font-bold tracking-tight">PV</span>
            </div>
            <span className="text-[20px] font-semibold tracking-tight text-slate-900">PracticeVital</span>
          </div>
          <p className="text-[13px] text-slate-500">Performance insight for group therapy practices</p>
        </div>

        {/* Card */}
        <div className="rounded-2xl border border-slate-200/80 bg-white shadow-[0_4px_24px_rgba(0,0,0,0.06)] overflow-hidden">
          <div className="px-6 pt-6 pb-5 border-b border-slate-100">
            <p className="text-[12px] font-semibold text-slate-500 uppercase tracking-wider mb-3">Log in as</p>
            <div className="space-y-2">
              {ROLES.map(({ key, label, description, icon: Icon }) => (
                <button
                  key={key}
                  onClick={() => setTab(key)}
                  className={`w-full flex items-center gap-3 rounded-xl px-4 py-3 text-left transition-all border ${
                    tab === key
                      ? "border-teal-300 bg-teal-50 shadow-[0_0_0_3px_rgba(20,184,166,0.1)]"
                      : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  <div
                    className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                      tab === key ? "bg-teal-100" : "bg-slate-100"
                    }`}
                  >
                    <Icon size={15} className={tab === key ? "text-teal-700" : "text-slate-500"} />
                  </div>
                  <div>
                    <div className={`text-[13px] font-medium ${tab === key ? "text-teal-900" : "text-slate-700"}`}>
                      {label}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{description}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Contextual options */}
          <div className="px-6 py-4">
            {tab === "supervisor" && (
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                  Supervising team
                </label>
                <select
                  value={team}
                  onChange={(e) => setTeam(e.target.value as Team)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-[13px] text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-400"
                >
                  {TEAMS.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
            )}

            {tab === "clinician" && (
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                  I am
                </label>
                <select
                  value={clinicianId}
                  onChange={(e) => setClinicianId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-[13px] text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-400"
                >
                  {activeClinicians.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} — {c.role}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {tab === "owner" && (
              <p className="text-[12px] text-slate-400">
                Access to all clinicians, teams, locations, and administrative settings.
              </p>
            )}

            <button
              onClick={enter}
              className="mt-4 w-full rounded-xl bg-teal-700 text-white text-[14px] font-semibold py-3 hover:bg-teal-800 active:bg-teal-900 transition-colors"
            >
              Enter dashboard →
            </button>
          </div>
        </div>

        {/* Compliance footer */}
        <div className="mt-5 flex items-center justify-center gap-4">
          {["HIPAA", "PIPEDA", "PCI"].map((badge) => (
            <span key={badge} className="flex items-center gap-1 text-[11px] text-slate-400">
              <ShieldCheck size={11} className="text-emerald-500" />
              {badge}
            </span>
          ))}
        </div>
        <p className="text-center text-[11px] text-slate-400 mt-2">
          BAA on file · No long-term contracts · Cancel anytime
        </p>
      </div>
    </div>
  );
}
