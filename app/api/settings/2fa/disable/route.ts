import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authenticator } from "otplib";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rateLimit";

// Requires a currently-valid code to turn 2FA off -- proves whoever's
// sitting at this already-signed-in browser still controls the
// authenticator, rather than letting a stolen/unattended session quietly
// downgrade the account's security.
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const userId = (session.user as any).id as string;

  const { code } = await req.json();

  const { allowed, retryAfterMs } = rateLimit(`2fa-disable:${userId}`, 10, 10 * 60 * 1000);
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many attempts. Wait a bit and try again." },
      { status: 429, headers: { "Retry-After": String(Math.ceil(retryAfterMs / 1000)) } }
    );
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user?.twoFactorEnabled || !user.twoFactorSecret) {
    return NextResponse.json({ error: "Two-factor authentication isn't enabled." }, { status: 400 });
  }
  if (!code || typeof code !== "string" || !authenticator.check(code, user.twoFactorSecret)) {
    return NextResponse.json({ error: "Enter a valid code from your authenticator app to disable 2FA." }, { status: 400 });
  }

  await prisma.user.update({
    where: { id: userId },
    data: { twoFactorEnabled: false, twoFactorSecret: null },
  });
  return NextResponse.json({ success: true });
}
