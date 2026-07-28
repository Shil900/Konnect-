import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { requireAdmin } from "@/lib/requireAdmin";
import { buildAuthorizeUrl, tiktokConfigured } from "@/lib/tiktok";

// Admin-only, same pattern as every other admin-gated route in this app --
// re-checked server-side rather than trusting that only an admin would
// ever see the "Connect" button.
export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  if (!tiktokConfigured()) {
    return NextResponse.json(
      { error: "TikTok isn't configured yet -- see TIKTOK_SETUP.md." },
      { status: 400 }
    );
  }

  const redirectUri = `${process.env.NEXTAUTH_URL}/api/tiktok/oauth/callback`;
  const state = randomBytes(16).toString("hex");

  const res = NextResponse.redirect(buildAuthorizeUrl(redirectUri, state));
  // Short-lived, httpOnly CSRF check -- verified against the `state`
  // TikTok sends back to the callback below. 10 minutes is generous for
  // an admin to complete the TikTok login/consent screen.
  //
  // secure:true unconditionally would silently fail to set this cookie
  // over plain http (breaks local dev entirely, where NEXTAUTH_URL is
  // http://localhost:3000) -- same "secure cookies only over https"
  // logic NextAuth itself uses (see next-auth's useSecureCookies).
  res.cookies.set("tiktok_oauth_state", state, {
    httpOnly: true,
    secure: (process.env.NEXTAUTH_URL ?? "").startsWith("https://"),
    sameSite: "lax",
    maxAge: 600,
    path: "/",
  });
  return res;
}
