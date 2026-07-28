import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// "Active Devices" -- LoginEvent rows grouped by their parsed device
// label (see lib/deviceParser.ts) into one row per distinct
// browser/OS combo, with a last-seen timestamp and whether that device
// has been marked trusted (see TrustedDevice).
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const userId = (session.user as any).id as string;

  const [events, trusted] = await Promise.all([
    prisma.loginEvent.findMany({ where: { userId }, orderBy: { createdAt: "desc" } }),
    prisma.trustedDevice.findMany({ where: { userId } }),
  ]);

  const trustedSet = new Set(trusted.map((t: { device: string }) => t.device));
  const byDevice = new Map<string, { device: string; lastSeen: Date; ipAddress: string | null; count: number }>();
  for (const e of events) {
    const existing = byDevice.get(e.device);
    if (!existing) {
      byDevice.set(e.device, { device: e.device, lastSeen: e.createdAt, ipAddress: e.ipAddress, count: 1 });
    } else {
      existing.count += 1;
    }
  }

  const devices = Array.from(byDevice.values())
    .sort((a, b) => b.lastSeen.getTime() - a.lastSeen.getTime())
    .map((d) => ({ ...d, trusted: trustedSet.has(d.device) }));

  return NextResponse.json(devices);
}

// Toggle a device's trusted state -- body: { device: string, trusted: boolean }
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const userId = (session.user as any).id as string;

  const { device, trusted } = await req.json();
  if (!device || typeof device !== "string") {
    return NextResponse.json({ error: "device is required" }, { status: 400 });
  }

  if (trusted) {
    await prisma.trustedDevice.upsert({
      where: { userId_device: { userId, device } },
      update: {},
      create: { userId, device },
    });
  } else {
    await prisma.trustedDevice.deleteMany({ where: { userId, device } });
  }

  return NextResponse.json({ success: true });
}
