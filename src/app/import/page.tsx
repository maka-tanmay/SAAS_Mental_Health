"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { useApp } from "@/lib/store/AppContext";
import { parseCsv, normalizeStatus } from "@/lib/csv";
import { fmtCurrency, fmtNum } from "@/lib/format";
import { SectionCard, Pill } from "@/components/Kpi";
import type { Client, SessionRecord, SessionStatus } from "@/lib/data/types";

type FieldKey = "clinician" | "client" | "date" | "status" | "serviceCode";
const FIELDS: { key: FieldKey; label: string; required: boolean }[] = [
  { key: "clinician", label: "Clinician name", required: true },
  { key: "client", label: "Client name", required: true },
  { key: "date", label: "Session date", required: true },
  { key: "status", label: "Status", required: true },
  { key: "serviceCode", label: "Service code", required: false },
];

interface ValidatedRow {
  index: number;
  clinicianName: string;
  clinicianId?: string;
  clientName: string;
  clientId?: string;
  isNewClient: boolean;
  date: string;
  status?: SessionStatus;
  serviceCode: string;
  error?: string;
}

export default function ImportPage() {
  const { dataset, settings, importRecords } = useApp();
  const [mode, setMode] = useState<"csv" | "quick">("csv");

  return (
    <div className="max-w-5xl space-y-5">
      <div>
        <h1 className="text-lg font-semibold text-slate-900">Import Session Data</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          For practices without a live EHR sync yet. Faster and safer than maintaining this in a spreadsheet — every row is
          validated against your actual roster before anything is committed.
        </p>
      </div>

      <div className="inline-flex rounded-md bg-slate-100 p-1">
        {(["csv", "quick"] as const).map((m) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium ${mode === m ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}
          >
            {m === "csv" ? "Import CSV" : "Quick entry"}
          </button>
        ))}
      </div>

      {mode === "csv" ? <CsvImport dataset={dataset} settings={settings} importRecords={importRecords} /> : <QuickEntry />}
    </div>
  );
}

function CsvImport({
  dataset,
  settings,
  importRecords,
}: {
  dataset: ReturnType<typeof useApp>["dataset"];
  settings: ReturnType<typeof useApp>["settings"];
  importRecords: ReturnType<typeof useApp>["importRecords"];
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<Record<FieldKey, string>>({ clinician: "", client: "", date: "", status: "", serviceCode: "" });
  const [committed, setCommitted] = useState<string | null>(null);

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const { headers: h, rows: r } = parseCsv(String(reader.result ?? ""));
      setHeaders(h);
      setRows(r);
      setCommitted(null);
      // best-effort auto-map by header name
      const auto: Record<FieldKey, string> = { clinician: "", client: "", date: "", status: "", serviceCode: "" };
      for (const field of FIELDS) {
        const match = h.find((hd) => hd.toLowerCase().includes(field.key.toLowerCase()) || hd.toLowerCase().includes(field.label.toLowerCase().split(" ")[0]));
        if (match) auto[field.key] = match;
      }
      setMapping(auto);
    };
    reader.readAsText(file);
  }

  const validated: ValidatedRow[] = useMemo(() => {
    if (!mapping.clinician || !mapping.client || !mapping.date || !mapping.status) return [];
    const clinicianIdx = headers.indexOf(mapping.clinician);
    const clientIdx = headers.indexOf(mapping.client);
    const dateIdx = headers.indexOf(mapping.date);
    const statusIdx = headers.indexOf(mapping.status);
    const codeIdx = mapping.serviceCode ? headers.indexOf(mapping.serviceCode) : -1;

    return rows.map((row, index) => {
      const clinicianName = row[clinicianIdx]?.trim() ?? "";
      const clientName = row[clientIdx]?.trim() ?? "";
      const rawDate = row[dateIdx]?.trim() ?? "";
      const rawStatus = row[statusIdx]?.trim() ?? "";
      const rawCode = codeIdx >= 0 ? row[codeIdx]?.trim() : "";

      const clinician = dataset.clinicians.find((c) => c.active && c.name.toLowerCase() === clinicianName.toLowerCase());
      const date = /^\d{4}-\d{2}-\d{2}/.test(rawDate) ? rawDate.slice(0, 10) : isNaN(Date.parse(rawDate)) ? "" : new Date(rawDate).toISOString().slice(0, 10);
      const status = normalizeStatus(rawStatus) as SessionStatus | null;
      const serviceCode = settings.serviceCodes.find((sc) => sc.code === rawCode)?.code ?? "90834";

      let error: string | undefined;
      if (!clinician) error = `No active clinician named "${clinicianName}"`;
      else if (!date) error = `Unrecognized date "${rawDate}"`;
      else if (!status) error = `Unrecognized status "${rawStatus}"`;

      const existingClient = clinician
        ? dataset.clients.find((c) => c.clinicianId === clinician.id && c.name.toLowerCase() === clientName.toLowerCase())
        : undefined;

      return {
        index,
        clinicianName,
        clinicianId: clinician?.id,
        clientName,
        clientId: existingClient?.id,
        isNewClient: !existingClient,
        date,
        status: status ?? undefined,
        serviceCode,
        error,
      };
    });
  }, [rows, headers, mapping, dataset, settings]);

  const validRows = validated.filter((r) => !r.error);
  const mappingComplete = FIELDS.filter((f) => f.required).every((f) => mapping[f.key]);

  const commit = useCallback(() => {
    const newSessions: SessionRecord[] = [];
    const newClients: Client[] = [];
    const createdClientIds = new Map<string, string>();
    const stamp = Date.now();

    for (const row of validRows) {
      let clientId = row.clientId;
      if (!clientId) {
        const cacheKey = `${row.clinicianId}::${row.clientName.toLowerCase()}`;
        clientId = createdClientIds.get(cacheKey);
        if (!clientId) {
          clientId = `ct_import_${stamp}_${row.index}`;
          createdClientIds.set(cacheKey, clientId);
          newClients.push({ id: clientId, name: row.clientName, clinicianId: row.clinicianId!, intakeDate: row.date, status: "active" });
        }
      }
      const rate = settings.serviceCodes.find((sc) => sc.code === row.serviceCode)?.rate ?? 0;
      newSessions.push({
        id: `sx_import_${stamp}_${row.index}`,
        date: row.date,
        clinicianId: row.clinicianId!,
        clientId,
        status: row.status!,
        serviceCode: row.serviceCode,
        revenue: row.status === "completed" ? rate : 0,
        noteCompleted: false,
        hasFutureBooking: false,
      });
    }

    importRecords(newSessions, newClients);
    setCommitted(`Imported ${newSessions.length} session(s) and created ${newClients.length} new client record(s).`);
    setRows([]);
    setHeaders([]);
  }, [validRows, settings.serviceCodes, importRecords]);

  return (
    <div className="space-y-4">
      <SectionCard title="1. Upload a CSV export">
        <input ref={fileRef} type="file" accept=".csv,text/csv" onChange={handleFile} className="text-sm" />
        <p className="text-xs text-slate-400 mt-2">Expected columns: clinician name, client name, session date, status, service code (optional).</p>
      </SectionCard>

      {headers.length > 0 && (
        <SectionCard title="2. Map columns">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {FIELDS.map((f) => (
              <label key={f.key} className="text-xs text-slate-600">
                {f.label} {f.required && <span className="text-rose-500">*</span>}
                <select
                  value={mapping[f.key]}
                  onChange={(e) => setMapping((m) => ({ ...m, [f.key]: e.target.value }))}
                  className="mt-1 w-full rounded-md border border-slate-200 px-2 py-1.5 text-xs"
                >
                  <option value="">— none —</option>
                  {headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </SectionCard>
      )}

      {mappingComplete && validated.length > 0 && (
        <SectionCard
          title={`3. Review (${validRows.length} valid / ${validated.length} rows)`}
          action={
            <button onClick={commit} disabled={validRows.length === 0} className="rounded-md bg-teal-700 text-white text-xs font-medium px-3 py-1.5 hover:bg-teal-800 disabled:opacity-50">
              Commit {validRows.length} row(s)
            </button>
          }
        >
          <div className="max-h-72 overflow-y-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-[10px] uppercase tracking-wide text-slate-400 border-b border-slate-100">
                  <th className="py-1">Clinician</th>
                  <th className="py-1">Client</th>
                  <th className="py-1">Date</th>
                  <th className="py-1">Status</th>
                  <th className="py-1">Code</th>
                  <th className="py-1">Result</th>
                </tr>
              </thead>
              <tbody>
                {validated.slice(0, 200).map((r) => (
                  <tr key={r.index} className="border-b border-slate-50 last:border-0">
                    <td className="py-1 text-slate-600">{r.clinicianName}</td>
                    <td className="py-1 text-slate-600">
                      {r.clientName} {r.isNewClient && !r.error && <Pill tone="amber">new</Pill>}
                    </td>
                    <td className="py-1 text-slate-500">{r.date || "—"}</td>
                    <td className="py-1 text-slate-500">{r.status ?? "—"}</td>
                    <td className="py-1 text-slate-500">{r.serviceCode}</td>
                    <td className="py-1">{r.error ? <Pill tone="rose">{r.error}</Pill> : <Pill tone="emerald">valid</Pill>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}

      {committed && <p className="text-sm text-emerald-700">{committed}</p>}
    </div>
  );
}

function QuickEntry() {
  const { dataset, settings, importRecords } = useApp();
  const activeClinicians = dataset.clinicians.filter((c) => c.active);
  const [clinicianId, setClinicianId] = useState(activeClinicians[0]?.id ?? "");
  const [clientName, setClientName] = useState("");
  const [date, setDate] = useState(dataset.generatedAt);
  const [status, setStatus] = useState<SessionStatus>("completed");
  const [serviceCode, setServiceCode] = useState(settings.serviceCodes[1]?.code ?? "90834");
  const [recent, setRecent] = useState<{ clinician: string; client: string; date: string; status: string }[]>([]);

  const clientsForClinician = dataset.clients.filter((c) => c.clinicianId === clinicianId);

  const submit = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    if (!clinicianId || !clientName.trim()) return;
    const clinician = dataset.clinicians.find((c) => c.id === clinicianId)!;
    const existing = clientsForClinician.find((c) => c.name.toLowerCase() === clientName.trim().toLowerCase());
    const stamp = Date.now();
    const clientId = existing?.id ?? `ct_quick_${stamp}`;
    const newClients = existing ? [] : [{ id: clientId, name: clientName.trim(), clinicianId, intakeDate: date, status: "active" as const }];
    const rate = settings.serviceCodes.find((sc) => sc.code === serviceCode)?.rate ?? 0;

    importRecords(
      [
        {
          id: `sx_quick_${stamp}`,
          date,
          clinicianId,
          clientId,
          status,
          serviceCode,
          revenue: status === "completed" ? rate : 0,
          noteCompleted: false,
          hasFutureBooking: false,
        },
      ],
      newClients,
    );

    setRecent((r) => [{ clinician: clinician.name, client: clientName.trim(), date, status }, ...r].slice(0, 8));
    setClientName("");
  }, [clinicianId, clientName, clientsForClinician, dataset.clinicians, date, importRecords, serviceCode, settings.serviceCodes, status, setClientName]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <SectionCard title="Add a session">
        <form onSubmit={submit} className="space-y-3">
          <label className="block text-xs text-slate-600">
            Clinician
            <select value={clinicianId} onChange={(e) => setClinicianId(e.target.value)} className="mt-1 w-full rounded-md border border-slate-200 px-2 py-1.5 text-sm">
              {activeClinicians.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs text-slate-600">
            Client (existing or new name)
            <input
              list="client-options"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              autoFocus
              className="mt-1 w-full rounded-md border border-slate-200 px-2 py-1.5 text-sm"
              placeholder="Type or pick a client"
            />
            <datalist id="client-options">
              {clientsForClinician.map((c) => (
                <option key={c.id} value={c.name} />
              ))}
            </datalist>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs text-slate-600">
              Date
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="mt-1 w-full rounded-md border border-slate-200 px-2 py-1.5 text-sm" />
            </label>
            <label className="block text-xs text-slate-600">
              Status
              <select value={status} onChange={(e) => setStatus(e.target.value as SessionStatus)} className="mt-1 w-full rounded-md border border-slate-200 px-2 py-1.5 text-sm">
                <option value="completed">Completed</option>
                <option value="no-show">No-show</option>
                <option value="late-cancel">Late cancel</option>
                <option value="client-cancel">Client cancel</option>
                <option value="clinician-cancel">Clinician cancel</option>
              </select>
            </label>
          </div>
          <label className="block text-xs text-slate-600">
            Service code
            <select value={serviceCode} onChange={(e) => setServiceCode(e.target.value)} className="mt-1 w-full rounded-md border border-slate-200 px-2 py-1.5 text-sm">
              {settings.serviceCodes.map((sc) => (
                <option key={sc.code} value={sc.code}>
                  {sc.code} — {sc.label} ({fmtCurrency(sc.rate)})
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="rounded-md bg-teal-700 text-white text-sm font-medium px-4 py-2 hover:bg-teal-800">
            Add session
          </button>
          <p className="text-[11px] text-slate-400">Press Enter from any field to submit and keep going.</p>
        </form>
      </SectionCard>

      <SectionCard title="Just added">
        {recent.length === 0 ? (
          <p className="text-sm text-slate-400">Nothing added yet this session.</p>
        ) : (
          <ul className="space-y-1.5 text-sm">
            {recent.map((r, i) => (
              <li key={i} className="flex items-center justify-between border-b border-slate-50 last:border-0 pb-1.5">
                <span className="text-slate-700">
                  {r.client} <span className="text-slate-400">· {r.clinician}</span>
                </span>
                <span className="text-xs text-slate-500">
                  {r.date} · {r.status}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-slate-400 mt-3">
          {fmtNum(recent.length)} session(s) added — already reflected in every dashboard and report.
        </p>
      </SectionCard>
    </div>
  );
}
