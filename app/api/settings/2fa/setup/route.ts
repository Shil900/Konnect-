import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authenticator } from "otplib";
import QRCode from "qrcode";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Step 1 of turning on 2FA: generate a fresh TOTP secret, store it
// (twoFactorEnabled stays false until /verify confirms the user actually
// scanned it and can produce a valid code), and return a scannable QR
// code so the settings page can render it without any client-side QR
// library.
export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const userId = (session.user as any).id as string;

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (user.twoFactorEnabled) {
    return NextResponse.json({ error: "Two-factor authentication is already enabled." }, { status: 400 });
  }

  const secret = authenticator.generateSecret();
  const otpauthUrl = authenticator.keyuri(user.email, "KenGen Connect", secret);
  const qrDataUrl = await QRCode.toDataURL(otpauthUrl);

  // Stored now, but inert -- authorize() only enforces 2FA once
  // twoFactorEnabled flips to true in /verify below, so generating (or
  // re-generating) a secret never locks anyone out mid-setup.
  await prisma.user.update({ where: { id: userId }, data: { twoFactorSecret: secret } });

  return NextResponse.json({ secret, otpauthUrl, qrDataUrl });
}
