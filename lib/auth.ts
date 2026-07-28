import type { NextAuthOptions, Session } from "next-auth";
import type { JWT } from "next-auth/jwt";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import AzureADProvider from "next-auth/providers/azure-ad";
import { authenticator } from "otplib";
import { prisma } from "@/lib/prisma";
import { config } from "@/lib/config";
import { parseDeviceLabel } from "@/lib/deviceParser";
import { notifyUser } from "@/lib/notify";
import { rateLimit } from "@/lib/rateLimit";

const ALLOWED_DOMAIN = config.emailDomain;

// Best-effort login logging + a new/untrusted-device security alert --
// never allowed to block or fail a sign-in that's otherwise valid, same
// "email is nice-to-have, not required" spirit as sendMeetingInviteEmail.
async function logLoginAndMaybeAlert(userId: string, req?: { headers?: Record<string, unknown> }) {
  try {
    const rawUA = req?.headers?.["user-agent"];
    const userAgent = Array.isArray(rawUA) ? rawUA[0] : (rawUA as string | undefined);
    const rawFwd = req?.headers?.["x-forwarded-for"];
    const forwarded = Array.isArray(rawFwd) ? rawFwd[0] : (rawFwd as string | undefined);
    const ipAddress = forwarded ? forwarded.split(",")[0].trim() : null;
    const device = parseDeviceLabel(userAgent);

    await prisma.loginEvent.create({
      data: { userId, userAgent: userAgent ?? null, device, ipAddress },
    });

    const trusted = await prisma.trustedDevice.findUnique({
      where: { userId_device: { userId, device } },
    });
    if (!trusted) {
      await notifyUser({
        recipientId: userId,
        type: "security",
        message: `New sign-in from an unrecognized device (${device}). If this wasn't you, review your account's Security settings.`,
        link: "/settings",
      });
    }
  } catch (err) {
    console.error("Login logging/security-alert failed:", err);
  }
}

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt" },
  pages: {
    signIn: "/signin",
  },
  providers: [
    // --- DEMO AUTH -------------------------------------------------------
    // This lets the skeleton run with zero external setup: no password,
    // just a company email -- but it's a real login, not a backdoor
    // registration. An account has to already exist (created via /signup)
    // for sign-in to succeed. Set COMPANY_EMAIL_DOMAIN in .env to your
    // domain. Replace with GoogleProvider / AzureADProvider (see imports
    // above) to wire up real company SSO -- the rest of the app (session,
    // pages, middleware) does not need to change.
    CredentialsProvider({
      name: "Work email",
      credentials: {
        email: { label: "Work email", type: "email" },
        // Only required for accounts with twoFactorEnabled -- the sign-in
        // page pre-checks this via /api/auth-check-2fa before rendering
        // the second field, but authorize() below re-verifies for real
        // regardless of what the client claims, same as every other
        // server-side check in this app.
        totpCode: { label: "Authenticator code", type: "text" },
      },
      async authorize(credentials, req) {
        const email = credentials?.email?.toLowerCase().trim();
        if (!email || !email.endsWith(`@${ALLOWED_DOMAIN}`)) {
          throw new Error(`Only @${ALLOWED_DOMAIN} email addresses can sign in.`);
        }

        // This is the real login endpoint (both the passwordless email
        // check and the TOTP check below happen here), so it's the actual
        // brute-force surface for an account's 2FA code -- keyed by email
        // rather than IP so rotating source addresses doesn't help.
        const { allowed, retryAfterMs } = rateLimit(`signin:${email}`, 10, 10 * 60 * 1000);
        if (!allowed) {
          const minutes = Math.ceil(retryAfterMs / 60000);
          throw new Error(`Too many sign-in attempts. Try again in about ${minutes} minute${minutes === 1 ? "" : "s"}.`);
        }

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) {
          throw new Error("No account found for that email. Create one on the sign-up page first.");
        }

        if (user.twoFactorEnabled) {
          const code = credentials?.totpCode?.trim();
          if (!code) {
            // Distinct, specific error string the sign-in page checks for
            // to know it should render the "enter your code" step, rather
            // than showing this as a generic failure.
            throw new Error("2FA_REQUIRED");
          }
          const valid = user.twoFactorSecret && authenticator.check(code, user.twoFactorSecret);
          if (!valid) {
            throw new Error("Invalid authenticator code.");
          }
        }

        await logLoginAndMaybeAlert(user.id, req as { headers?: Record<string, unknown> } | undefined);

        return { id: user.id, email: user.email, name: user.name, sessionVersion: user.sessionVersion };
      },
    }),

    // --- REAL SSO ----------------------------------------------------------
    // Only registered when the corresponding env vars are actually set (see
    // .env.example / SSO_SETUP.md), so the zero-setup demo login above keeps
    // working untouched for anyone who hasn't created a Google/Azure app yet.
    ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? [
          GoogleProvider({
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          }),
        ]
      : []),
    ...(process.env.AZURE_AD_CLIENT_ID && process.env.AZURE_AD_CLIENT_SECRET && process.env.AZURE_AD_TENANT_ID
      ? [
          AzureADProvider({
            clientId: process.env.AZURE_AD_CLIENT_ID,
            clientSecret: process.env.AZURE_AD_CLIENT_SECRET,
            tenantId: process.env.AZURE_AD_TENANT_ID,
          }),
        ]
      : []),
  ],
  callbacks: {
    async signIn({ user, account, profile }: any) {
      // The credentials flow already fully verifies the account (domain,
      // existence, 2FA) inside authorize() above -- nothing left to check.
      if (!account || account.provider === "credentials") return true;

      // Google / Azure AD OAuth login. NextAuth doesn't run authorize()
      // for these -- this callback is the equivalent gate.
      const email = (profile?.email as string | undefined)?.toLowerCase().trim();
      if (!email || !email.endsWith(`@${ALLOWED_DOMAIN}`)) {
        return false; // NextAuth redirects to /signin?error=AccessDenied
      }

      // Just-in-time provisioning: once real SSO is configured, the
      // identity provider is authoritative for who's a valid employee, so
      // the first successful sign-in creates the account instead of making
      // people go through the separate email-code /signup flow (which
      // still exists, for the credentials/demo path above).
      let dbUser = await prisma.user.findUnique({ where: { email } });
      if (!dbUser) {
        dbUser = await prisma.user.create({
          data: {
            email,
            name: (profile?.name as string | undefined) || email.split("@")[0],
            avatarUrl: (profile?.picture as string | undefined) ?? null,
          },
        });
      }

      // Deliberate mutation: NextAuth passes this exact `user` object
      // reference into the jwt() callback right after this one, so setting
      // the real internal id/sessionVersion here is what makes jwt() treat
      // an OAuth login the same as a credentials authorize() return value.
      user.id = dbUser.id;
      user.sessionVersion = dbUser.sessionVersion;

      // No request/header access in this callback for OAuth providers (v4
      // limitation), so this logs the sign-in without a device label --
      // still shows up in Security > Login history, just less detailed
      // than a credentials sign-in's entry.
      await logLoginAndMaybeAlert(dbUser.id);

      return true;
    },
    async jwt({ token, user }: { token: JWT; user?: { id: string; sessionVersion?: number } }) {
      if (user) {
        // Sign-in: stamp the token with the version that was current at
        // the moment of login.
        token.userId = user.id;
        token.sessionVersion = user.sessionVersion ?? 0;
      } else if (token.userId) {
        // Every subsequent refresh (no `user` -- this is an existing
        // session being re-validated): compare against the DB's current
        // version. "Sign out of all devices" bumps that column, so a
        // mismatch means this token predates that action.
        //
        // Deliberately NOT clearing token.userId here even when invalid --
        // doing so would make (session.user as any).id become undefined
        // and 500 the many pages/routes that assume it's always a string.
        // Marking token.invalid and letting SessionGuard sign the user out
        // client-side is the safer of the two designs.
        try {
          const current = await prisma.user.findUnique({
            where: { id: token.userId as string },
            select: { sessionVersion: true },
          });
          token.invalid = !current || current.sessionVersion !== token.sessionVersion;
        } catch {
          // DB hiccup -- fail open rather than signing everyone out.
          token.invalid = false;
        }
      }
      return token;
    },
    async session({ session, token }: { session: Session; token: JWT }) {
      if (session.user) (session.user as any).id = token.userId;
      (session as any).invalid = Boolean(token.invalid);
      return session;
    },
  },
};
