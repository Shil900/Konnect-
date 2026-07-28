import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rateLimit";

function initialsFrom(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

// Step 2 of signup: checks the 6-digit code against the pending
// registration created by /api/register, and only then actually creates
// the User row. The pending record is deleted either way it resolves
// (used or expired) so a code can't be replayed.
export async function POST(req: NextRequest) {
  const body = await req.json();
  const email = (body.email ?? "").toLowerCase().trim();
  const code = (body.code ?? "").trim();

  if (!email || !code) {
    return NextResponse.json({ error: "Email and code are required." }, { status: 400 });
  }

  // A 6-digit code (1M possibilities) with no attempt limit is brute-
  // forceable well within its 10-minute TTL -- key by email specifically
  // (not IP) so it can't be worked around by rotating source addresses.
  const { allowed, retryAfterMs } = rateLimit(`register-verify:${email}`, 10, 10 * 60 * 1000);
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many attempts. Request a new code and try again." },
      { status: 429, headers: { "Retry-After": String(Math.ceil(retryAfterMs / 1000)) } }
    );
  }

  const pending = await prisma.pendingRegistration.findUnique({ where: { email } });
  if (!pending) {
    return NextResponse.json(
      { error: "No pending signup for that email -- request a new code." },
      { status: 400 }
    );
  }

  if (pending.expiresAt.getTime() < Date.now()) {
    await prisma.pendingRegistration.delete({ where: { email } });
    return NextResponse.json({ error: "That code has expired -- request a new one." }, { status: 400 });
  }

  if (pending.code !== code) {
    return NextResponse.json({ error: "That code isn't right. Check your email and try again." }, { status: 400 });
  }

  // Someone could have raced this with another signup for the same
  // email between step 1 and step 2 -- treat that as "already exists"
  // rather than crashing on the unique constraint.
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    await prisma.pendingRegistration.delete({ where: { email } });
    return NextResponse.json(
      { error: "An account with that email already exists -- sign in instead." },
      { status: 409 }
    );
  }

  const user = await prisma.user.create({
    data: {
      email: pending.email,
      name: pending.name,
      title: pending.title,
      team: pending.team,
      avatarInitials: initialsFrom(pending.name),
    },
  });

  await prisma.pendingRegistration.delete({ where: { email } });

  return NextResponse.json({ id: user.id, email: user.email }, { status: 201 });
}
