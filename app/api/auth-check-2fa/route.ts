import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { config } from "@/lib/config";
import { rateLimit, clientIp } from "@/lib/rateLimit";

// Lets the sign-in page know, before it calls signIn(), whether it needs
// to render a second "enter your authenticator code" field. This is a
// pure UX convenience -- authorize() in lib/auth.ts independently
// re-checks twoFactorEnabled server-side regardless of what this route
// said, so a client that skips/spoofs this call gains nothing. Always
// returns false for an email that isn't a real account, so this can't be
// used to enumerate which addresses have accounts.
export async function POST(req: NextRequest) {
  // Unauthenticated by design -- throttle by IP so it can't be hammered
  // as a scanning tool even though it's built not to leak account
  // existence.
  const { allowed, retryAfterMs } = rateLimit(`auth-check-2fa:${clientIp(req)}`, 30, 5 * 60 * 1000);
  if (!allowed) {
    return NextResponse.json(
      { twoFactorEnabled: false },
      { status: 429, headers: { "Retry-After": String(Math.ceil(retryAfterMs / 1000)) } }
    );
  }

  const { email } = await req.json();
  const clean = typeof email === "string" ? email.toLowerCase().trim() : "";
  if (!clean || !clean.endsWith(`@${config.emailDomain}`)) {
    return NextResponse.json({ twoFactorEnabled: false });
  }

  const user = await prisma.user.findUnique({ where: { email: clean }, select: { twoFactorEnabled: true } });
  return NextResponse.json({ twoFactorEnabled: Boolean(user?.twoFactorEnabled) });
}
