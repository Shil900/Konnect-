import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/requireAdmin";
import { prisma } from "@/lib/prisma";
import { exchangeCodeForToken, fetchAccountInfo } from "@/lib/tiktok";

export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.redirect(new URL("/signin", req.url));
  }

  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const error = req.nextUrl.searchParams.get("error");
  const expectedState = req.cookies.get("tiktok_oauth_state")?.value;

  const failUrl = new URL("/admin/integrations/tiktok", req.url);

  if (error) {
    failUrl.searchParams.set("error", error);
    return NextResponse.redirect(failUrl);
  }
  if (!code || !state || !expectedState || state !== expectedState) {
    failUrl.searchParams.set("error", "state_mismatch");
    return NextResponse.redirect(failUrl);
  }

  try {
    const redirectUri = `${process.env.NEXTAUTH_URL}/api/tiktok/oauth/callback`;
    const token = await exchangeCodeForToken(code, redirectUri);
    const account = await fetchAccountInfo(token.access_token);

    // Single shared connection -- replace whatever was connected before
    // rather than accumulating rows, since there's only ever one "the
    // KenGen TikTok account" at a time (see schema comment).
    await prisma.tikTokConnection.deleteMany({});
    await prisma.tikTokConnection.create({
      data: {
        openId: account.open_id,
        username: account.username ?? account.display_name ?? null,
        accessToken: token.access_token,
        refreshToken: token.refresh_token,
        expiresAt: new Date(Date.now() + token.expires_in * 1000),
        scope: token.scope,
        connectedById: auth.userId,
      },
    });

    const successUrl = new URL("/admin/integrations/tiktok", req.url);
    successUrl.searchParams.set("connected", "1");
    const res = NextResponse.redirect(successUrl);
    res.cookies.delete("tiktok_oauth_state");
    return res;
  } catch (err) {
    console.error("TikTok OAuth callback failed:", err);
    failUrl.searchParams.set("error", "connect_failed");
    return NextResponse.redirect(failUrl);
  }
}
