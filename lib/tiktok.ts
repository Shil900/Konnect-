import { prisma } from "@/lib/prisma";

// Shared connection to the official @kengenkenya account (see
// prisma/schema.prisma's TikTokConnection and TIKTOK_SETUP.md for how to
// actually create the TikTok Developer app these env vars point at).
// Gated the same way the Google/Azure SSO providers are: the feature is
// simply absent until someone sets these up for real.
const CLIENT_KEY = process.env.TIKTOK_CLIENT_KEY;
const CLIENT_SECRET = process.env.TIKTOK_CLIENT_SECRET;

export function tiktokConfigured() {
  return Boolean(CLIENT_KEY && CLIENT_SECRET);
}

// Every read of the connection row (status page, API status route,
// getValidAccessToken below) goes through this instead of calling
// prisma.tikTokConnection directly, so that if the migration for this
// model hasn't been run yet (`npx prisma generate && npx prisma db push`
// after it was added to schema.prisma), the whole app treats it as
// simply "not connected" rather than throwing an unhandled error on
// every page that touches TikTok.
export async function findConnection() {
  try {
    return await prisma.tikTokConnection.findFirst({
      orderBy: { connectedAt: "desc" },
      include: { connectedBy: { select: { name: true } } },
    });
  } catch (err) {
    console.error("TikTok: couldn't read TikTokConnection (run `npx prisma generate && npx prisma db push`?):", err);
    return null;
  }
}

// TikTok for Developers v2 endpoints. Documented behavior as of when
// this was written -- TikTok's API surface does change, so if any of
// these calls start failing outright, check developers.tiktok.com's
// current docs before assuming the code is wrong.
const AUTH_URL = "https://www.tiktok.com/v2/auth/authorize/";
const TOKEN_URL = "https://open.tiktokapis.com/v2/oauth/token/";
const VIDEO_LIST_URL = "https://open.tiktokapis.com/v2/video/list/";
const USER_INFO_URL = "https://open.tiktokapis.com/v2/user/info/";
const POST_INIT_URL = "https://open.tiktokapis.com/v2/post/publish/video/init/";

// video.list  -- read the account's own videos (what Explore shows)
// user.info.basic -- who we're connected as, shown on the admin page
// video.publish -- required for the Content Posting API (see fetchAccountInfo/postVideo)
const SCOPES = "user.info.basic,video.list,video.publish";

export function buildAuthorizeUrl(redirectUri: string, state: string) {
  if (!CLIENT_KEY) throw new Error("TikTok is not configured (TIKTOK_CLIENT_KEY missing).");
  const params = new URLSearchParams({
    client_key: CLIENT_KEY,
    scope: SCOPES,
    response_type: "code",
    redirect_uri: redirectUri,
    state,
  });
  return `${AUTH_URL}?${params.toString()}`;
}

type TokenResponse = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  scope: string;
  open_id: string;
};

async function tokenRequest(body: Record<string, string>): Promise<TokenResponse> {
  if (!CLIENT_KEY || !CLIENT_SECRET) throw new Error("TikTok is not configured.");
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", "Cache-Control": "no-cache" },
    body: new URLSearchParams({ client_key: CLIENT_KEY, client_secret: CLIENT_SECRET, ...body }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`TikTok token request failed: ${res.status} ${text}`);
  return JSON.parse(text);
}

export function exchangeCodeForToken(code: string, redirectUri: string) {
  return tokenRequest({ code, grant_type: "authorization_code", redirect_uri: redirectUri });
}

function refreshAccessToken(refreshToken: string) {
  return tokenRequest({ grant_type: "refresh_token", refresh_token: refreshToken });
}

export async function fetchAccountInfo(accessToken: string) {
  const res = await fetch(`${USER_INFO_URL}?fields=open_id,username,display_name`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`TikTok user info failed: ${res.status} ${text}`);
  const data = JSON.parse(text);
  return data?.data?.user as { open_id: string; username?: string; display_name?: string };
}

// The one place anything else in the app should get a token from --
// TikTok access tokens are short-lived (24h by default), so this
// auto-refreshes (and persists the refreshed tokens) whenever we're
// within 5 minutes of expiry rather than making every caller worry
// about it.
export async function getValidAccessToken(): Promise<string | null> {
  const conn = await findConnection();
  if (!conn) return null;

  const soonToExpire = conn.expiresAt.getTime() - Date.now() < 5 * 60 * 1000;
  if (!soonToExpire) return conn.accessToken;

  try {
    const refreshed = await refreshAccessToken(conn.refreshToken);
    await prisma.tikTokConnection.update({
      where: { id: conn.id },
      data: {
        accessToken: refreshed.access_token,
        refreshToken: refreshed.refresh_token ?? conn.refreshToken,
        expiresAt: new Date(Date.now() + refreshed.expires_in * 1000),
        scope: refreshed.scope ?? conn.scope,
      },
    });
    return refreshed.access_token;
  } catch (err) {
    // Refresh tokens eventually expire too (TikTok's default is 365
    // days) -- when that happens this fails and someone needs to
    // reconnect via the admin page, same as any other expired
    // integration credential.
    console.error("TikTok token refresh failed -- reconnect via /admin/integrations/tiktok:", err);
    return null;
  }
}

export type TikTokVideo = {
  id: string;
  title?: string;
  cover_image_url?: string;
  share_url: string;
  embed_link?: string;
  create_time: number;
};

export async function fetchRecentVideos(maxCount = 12): Promise<TikTokVideo[]> {
  const token = await getValidAccessToken();
  if (!token) return [];

  const fields = "id,title,cover_image_url,share_url,embed_link,create_time";
  const res = await fetch(`${VIDEO_LIST_URL}?fields=${fields}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ max_count: maxCount }),
  });
  if (!res.ok) {
    console.error("TikTok video list failed:", res.status, await res.text().catch(() => ""));
    return [];
  }
  const data = await res.json().catch(() => null);
  return (data?.data?.videos ?? []) as TikTokVideo[];
}

// Content Posting API: PULL_FROM_URL init. Important caveat documented
// in TIKTOK_SETUP.md -- unaudited apps can only post to the connected
// creator's inbox as a draft for them to review and publish themselves
// from the TikTok app, not publish directly and automatically. That's a
// TikTok platform restriction, not a limitation of this code.
export async function initVideoPost(videoUrl: string, title: string) {
  const token = await getValidAccessToken();
  if (!token) throw new Error("TikTok isn't connected.");

  const res = await fetch(POST_INIT_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      post_info: { title, privacy_level: "SELF_ONLY", disable_duet: false, disable_comment: false, disable_stitch: false },
      source_info: { source: "PULL_FROM_URL", video_url: videoUrl },
    }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`TikTok post init failed: ${res.status} ${text}`);
  return JSON.parse(text);
}
