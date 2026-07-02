import { NextResponse } from "next/server";
import { ehrState } from "@/lib/server/ehrState";

export async function GET() {
  return NextResponse.json({
    connected: ehrState.connected,
    provider: ehrState.provider,
    lastSyncAt: ehrState.lastSyncAt,
    log: ehrState.log,
  });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  if (typeof body.provider === "string") ehrState.provider = body.provider;
  if (typeof body.connected === "boolean") ehrState.connected = body.connected;
  return NextResponse.json({ connected: ehrState.connected, provider: ehrState.provider });
}
