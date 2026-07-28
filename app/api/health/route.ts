import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Point Railway/Render/Fly's health check at this path. Deliberately
// unauthenticated (a health check can't sign in first) and deliberately
// checks a real DB round-trip rather than just "the process is alive" --
// a Next.js server can be up and responding while its database
// connection is broken (wrong DATABASE_URL, DB not reachable, etc.),
// and that distinction is exactly what a platform's health check needs
// to catch before routing traffic to this instance.
export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ status: "ok" });
  } catch (err) {
    console.error("Health check failed -- database unreachable:", err);
    return NextResponse.json({ status: "error", error: "Database unreachable" }, { status: 503 });
  }
}
