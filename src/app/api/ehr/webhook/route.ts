import { NextResponse } from "next/server";
import { ehrState, recordSync } from "@/lib/server/ehrState";
import { generateSyncBatch } from "@/lib/server/syncGenerator";

// Simulates the EHR pushing a single real-time event (e.g. "session.completed") rather
// than us polling for a batch — same underlying generator, framed as a push instead of a pull.
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const clinicianIds: string[] = body.clinicianIds ?? [];
  const clientsByClinician: Record<string, string[]> = body.clientsByClinician ?? {};
  const today: string = body.today ?? new Date().toISOString().slice(0, 10);

  if (!ehrState.connected) {
    return NextResponse.json({ error: "EHR not connected." }, { status: 409 });
  }

  const { newSessions, newClients } = generateSyncBatch({
    clinicianIds,
    clientsByClinician,
    today,
  });
  const single = { newSessions: newSessions.slice(0, 1), newClients: newSessions.length ? newClients : [] };

  const entry = {
    timestamp: new Date().toISOString(),
    provider: ehrState.provider,
    message: `Webhook event received: session.completed (${single.newSessions.length} record).`,
    newSessions: single.newSessions.length,
    newClients: single.newClients.length,
  };
  recordSync(entry);

  return NextResponse.json({ syncedAt: entry.timestamp, ...single, log: ehrState.log });
}
