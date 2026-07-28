import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { config } from "@/lib/config";
import { sendVerificationEmail } from "@/lib/email";
import { rateLimit, clientIp } from "@/lib/rateLimit";

const ALLOWED_DOMAIN = config.emailDomain;
const CODE_TTL_MINUTES = 10;

function generateCode() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// Step 1 of signup: validate the details, generate a 6-digit code, email
// it, and hold everything in PendingRegistration -- no User row exists
// yet. The account only actually gets created once the code is
// confirmed at /api/register/verify. Calling this again for the same
// email (e.g. "resend code") just overwrites the pending code/expiry.
export async function POST(req: NextRequest) {
  // Unauthenticated + triggers a real email send -- without a limit this
  // is a free mail-bombing/spam lever against any @company.com address.
  const { allowed, retryAfterMs } = rateLimit(`register:${clientIp(req)}`, 5, 15 * 60 * 1000);
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many attempts. Try again in a few minutes." },
      { status: 429, headers: { "Retry-After": String(Math.ceil(retryAfterMs / 1000)) } }
    );
  }

  const body = await req.json();
  const email = (body.email ?? "").toLowerCase().trim();
  const name = (body.name ?? "").trim();
  const title = (body.title ?? "").trim();
  const team = (body.team ?? "").trim();

  if (!email || !email.endsWith(`@${ALLOWED_DOMAIN}`)) {
    return NextResponse.json(
      { error: `Only @${ALLOWED_DOMAIN} email addresses can register.` },
      { status: 400 }
    );
  }
  if (!name) {
    return NextResponse.json({ error: "Full name is required." }, { status: 400 });
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json(
      { error: "An account with that email already exists -- sign in instead." },
      { status: 409 }
    );
  }

  const code = generateCode();
  const expiresAt = new Date(Date.now() + CODE_TTL_MINUTES * 60 * 1000);

  try {
    await sendVerificationEmail(email, code);
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message ?? "Couldn't send the verification email." },
      { status: 500 }
    );
  }

  await prisma.pendingRegistration.upsert({
    where: { email },
    update: { name, title: title || null, team: team || null, code, expiresAt },
    create: { email, name, title: title || null, team: team || null, code, expiresAt },
  });

  return NextResponse.json({ ok: true, email }, { status: 200 });
}
