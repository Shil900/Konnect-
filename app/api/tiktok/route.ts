import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/requireAdmin";
import { prisma } from "@/lib/prisma";
import { tiktokConfigured, findConnection } from "@/lib/tiktok";

// Connection status for the admin integrations page -- deliberately
// doesn't return the tokens themselves, just enough to show "connected
// as @handle" or "not connected".
export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const conn = await findConnection();

  return NextResponse.json({
    configured: tiktokConfigured(),
    connected: Boolean(conn),
    username: conn?.username ?? null,
    connectedByName: conn?.connectedBy?.name ?? null,
    connectedAt: conn?.connectedAt ?? null,
  });
}

export async function DELETE() {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    await prisma.tikTokConnection.deleteMany({});
  } catch {
    // Nothing to disconnect if the table/model doesn't exist yet -- same
    // "not connected" fallback as everywhere else in lib/tiktok.ts.
  }
  return NextResponse.json({ ok: true });
}
