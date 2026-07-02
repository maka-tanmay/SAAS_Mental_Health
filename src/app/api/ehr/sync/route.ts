import { NextResponse } from "next/server";
import { ehrState, recordSync } from "@/lib/server/ehrState";
import { generateSyncBatch } from "@/lib/server/syncGenerator";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const clinicianIds: string[] = body.clinicianIds ?? [];
  const clientsByClinician: Record<string, string[]> = body.clientsByClinician ?? {};
  const today: string = body.today ?? new Date().toISOString().slice(0, 10);

  if (!ehrState.connected) {
    return NextResponse.json({ error: "EHR not connected. Connect a provider in Settings first." }, { status: 409 });
  }

  const { newSessions, newClients } = generateSyncBatch({ clinicianIds, clientsByClinician, today });

  const entry = {
    timestamp: new Date().toISOString(),
    provider: ehrState.provider,
    message: `Pulled ${newSessions.length} session${newSessions.length === 1 ? "" : "s"}${
      newClients.length ? ` and ${newClients.length} new intake${newClients.length === 1 ? "" : "s"}` : ""
    } from ${ehrState.provider}.`,
    newSessions: newSessions.length,
    newClients: newClients.length,
  };
  recordSync(entry);

  return NextResponse.json({
    syncedAt: entry.timestamp,
    newSessions,
    newClients,
    log: ehrState.log,
  });
}
