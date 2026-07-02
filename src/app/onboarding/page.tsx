"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/lib/store/AppContext";
import type { EhrProvider } from "@/lib/data/types";

const EHR_PROVIDERS: EhrProvider[] = [
  "SimplePractice", "TherapyNotes", "TheraNest", "PracticeQ", "Jane App", "TherapyAppointment", "Sessions Health", "Healthie",
];

const STEPS = ["Connect", "Customize", "Coach"] as const;

export default function OnboardingPage() {
  const router = useRouter();
  const { dataset, settings, setEhrProvider, setBaaSigned, updateWeeklyGoal, updateRetentionSettings, updateNotesDeadline, completeOnboarding } = useApp();
  const [step, setStep] = useState(0);
  const [provider, setProvider] = useState<EhrProvider>(settings.ehrProvider);
  const [baa, setBaa] = useState(settings.baaSigned);
  const [testStatus, setTestStatus] = useState<"idle" | "testing" | "connected" | "error">("idle");
  const [retentionThreshold, setRetentionThreshold] = useState(settings.retentionSessionThreshold);
  const [notesDeadline, setNotesDeadline] = useState(settings.notesDeadlineDays);
  const [goals, setGoals] = useState<Record<string, number>>(
    Object.fromEntries(dataset.clinicians.filter((c) => c.active).map((c) => [c.id, settings.weeklyGoals[c.id] ?? c.weeklyGoal])),
  );

  async function testConnection() {
    setTestStatus("testing");
    try {
      const res = await fetch("/api/ehr/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, connected: true }),
      });
      setTestStatus(res.ok ? "connected" : "error");
    } catch {
      setTestStatus("error");
    }
  }

  function finish() {
    setEhrProvider(provider, true);
    setBaaSigned(baa);
    updateRetentionSettings("sessions", retentionThreshold, settings.retentionDayThreshold);
    updateNotesDeadline(notesDeadline);
    Object.entries(goals).forEach(([id, goal]) => updateWeeklyGoal(id, goal));
    completeOnboarding();
    router.push("/dashboard");
  }

  return (
    <div className="min-h-screen w-full bg-slate-50 flex items-center justify-center px-4">
      <div className="w-full max-w-2xl">
        <div className="flex items-center justify-center gap-2 mb-6">
          {STEPS.map((s, i) => (
            <div key={s} className="flex items-center gap-2">
              <div
                className={`h-7 w-7 rounded-full flex items-center justify-center text-xs font-medium ${
                  i <= step ? "bg-teal-700 text-white" : "bg-slate-200 text-slate-500"
                }`}
              >
                {i + 1}
              </div>
              <span className={`text-sm ${i === step ? "text-slate-900 font-medium" : "text-slate-400"}`}>{s}</span>
              {i < STEPS.length - 1 && <div className="w-8 h-px bg-slate-300 mx-1" />}
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          {step === 0 && (
            <div>
              <h2 className="text-base font-semibold text-slate-900 mb-1">Connect your EHR</h2>
              <p className="text-sm text-slate-500 mb-4">
                We sync your scheduling, session, and billing data nightly. Your EHR stays the system of record — we just
                turn that data into performance insight.
              </p>
              <div className="grid grid-cols-2 gap-2">
                {EHR_PROVIDERS.map((p) => (
                  <button
                    key={p}
                    onClick={() => {
                      setProvider(p);
                      setTestStatus("idle");
                    }}
                    className={`rounded-md border px-3 py-2.5 text-sm text-left ${
                      provider === p ? "border-teal-600 bg-teal-50 text-teal-800" : "border-slate-200 text-slate-600"
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-600 mt-4">
                <input type="checkbox" checked={baa} onChange={(e) => setBaa(e.target.checked)} />
                I confirm a Business Associate Agreement (BAA) is in place
              </label>
              <div className="flex items-center gap-3 mt-3">
                <button
                  onClick={testConnection}
                  disabled={testStatus === "testing"}
                  className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:border-teal-300 hover:text-teal-700 disabled:opacity-50"
                >
                  {testStatus === "testing" ? "Testing connection…" : "Test connection"}
                </button>
                {testStatus === "connected" && <span className="text-xs text-emerald-600">Connected to {provider} via our sync API.</span>}
                {testStatus === "error" && <span className="text-xs text-rose-600">Couldn&apos;t reach the connector. Try again.</span>}
              </div>
            </div>
          )}

          {step === 1 && (
            <div>
              <h2 className="text-base font-semibold text-slate-900 mb-1">Customize your KPIs</h2>
              <p className="text-sm text-slate-500 mb-4">Set weekly session goals per clinician and your compliance thresholds.</p>
              <div className="grid grid-cols-2 gap-4 mb-4">
                <label className="text-xs text-slate-600">
                  Retention threshold (still active at session #)
                  <input
                    type="number"
                    value={retentionThreshold}
                    onChange={(e) => setRetentionThreshold(Number(e.target.value))}
                    className="mt-1 w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm"
                  />
                </label>
                <label className="text-xs text-slate-600">
                  Notes deadline (days)
                  <input
                    type="number"
                    value={notesDeadline}
                    onChange={(e) => setNotesDeadline(Number(e.target.value))}
                    className="mt-1 w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm"
                  />
                </label>
              </div>
              <div className="max-h-56 overflow-y-auto space-y-1.5">
                {dataset.clinicians.filter((c) => c.active).map((c) => (
                  <div key={c.id} className="flex items-center justify-between text-sm">
                    <span className="text-slate-600">
                      {c.name} <span className="text-slate-400 text-xs">({c.team})</span>
                    </span>
                    <input
                      type="number"
                      value={goals[c.id]}
                      onChange={(e) => setGoals((g) => ({ ...g, [c.id]: Number(e.target.value) }))}
                      className="w-16 rounded-md border border-slate-200 px-2 py-1 text-xs tabular-nums"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {step === 2 && (
            <div>
              <h2 className="text-base font-semibold text-slate-900 mb-1">You&apos;re ready to coach</h2>
              <p className="text-sm text-slate-500 mb-4">
                Your dashboard is configured with goals already in place. Your CRM brings clients in — we help you keep them.
              </p>
              <ul className="text-sm text-slate-600 space-y-1.5 list-disc pl-5">
                <li>EHR connected: {provider}</li>
                <li>Retention threshold: session {retentionThreshold}</li>
                <li>Notes deadline: {notesDeadline} days</li>
                <li>{Object.keys(goals).length} clinicians with goals configured</li>
              </ul>
            </div>
          )}

          <div className="flex items-center justify-between mt-6">
            <button
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={step === 0}
              className="text-sm text-slate-500 disabled:opacity-0"
            >
              Back
            </button>
            {step < STEPS.length - 1 ? (
              <button onClick={() => setStep((s) => s + 1)} className="rounded-md bg-teal-700 text-white text-sm font-medium px-4 py-2 hover:bg-teal-800">
                Continue
              </button>
            ) : (
              <button onClick={finish} className="rounded-md bg-teal-700 text-white text-sm font-medium px-4 py-2 hover:bg-teal-800">
                Go to dashboard
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
