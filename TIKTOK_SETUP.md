# Connecting the official @kengenkenya TikTok account

KenGen Connect can pull recent videos from the real @kengenkenya TikTok
account into Explore, and (admin-only) send videos to it. I can't create
the TikTok Developer app or connect the real account myself -- only
whoever has login access to @kengenkenya (or is a listed team member on
it) can do that part. Once it's created and the env vars below are set,
the "Connect" button on `/admin/integrations/tiktok` does the rest.

This is a single shared connection for the whole app (not a per-employee
login) -- one admin connects the real @kengenkenya account once, and
everyone benefits from the videos showing up in Explore.

## 1. Create a TikTok Developer app

1. Go to [developers.tiktok.com](https://developers.tiktok.com/) and sign in with an account that manages @kengenkenya (or ask whoever does to do this part).
2. **Manage apps > Create an app**. Fill in the basic details (name: "KenGen Connect", category, etc.).
3. Under **Products**, add:
   - **Login Kit** (needed for the OAuth connect flow)
   - **Display API** (needed to pull the account's video list for Explore)
   - **Content Posting API** (only needed if you want the "share to TikTok" post button to work)
4. Under the app's **Login Kit** settings, add this **Redirect URI**:
   - `http://localhost:3000/api/tiktok/oauth/callback` (local dev)
   - `https://<your-production-domain>/api/tiktok/oauth/callback` (once deployed)
5. Copy the app's **Client key** and **Client secret** into `.env`:
   ```
   TIKTOK_CLIENT_KEY="..."
   TIKTOK_CLIENT_SECRET="..."
   ```
6. Restart the dev server.

## 2. Connect the account

1. Sign in to KenGen Connect as an admin and go to **Settings > TikTok connection** (or `/admin/integrations/tiktok` directly).
2. Click **Connect @kengenkenya**. You'll be sent to TikTok's real login/consent screen -- sign in as @kengenkenya (or whoever has access) and approve.
3. You're redirected back showing "Connected as @kengenkenya". Explore's "On TikTok @kengenkenya" row now shows its recent videos.

## Important caveats (TikTok platform rules, not app bugs)

- **New TikTok Developer apps start in "sandbox"/unaudited mode.** In this mode, TikTok restricts what an app can do with real user data -- notably, some accounts/videos may not appear until TikTok reviews and approves the app for production use. If the video list comes back empty right after connecting, that's usually why.
- **Posting is restricted for unaudited apps.** The Content Posting API only lets an unaudited app send a video to the creator's TikTok inbox as a private draft -- someone still has to open the TikTok app and manually publish it. Fully automatic, unattended publishing requires TikTok to review and approve your app for that specific capability, which can take time and involves them checking your app's actual usage.
- **`PULL_FROM_URL` posting needs a real public URL.** TikTok's servers fetch the video directly from your server, so this only works once KenGen Connect is deployed somewhere with a real, public `NEXTAUTH_URL` -- it will not work against `localhost`.
- **Tokens expire.** Access tokens last ~24 hours (auto-refreshed by the app using the refresh token, see `lib/tiktok.ts`); refresh tokens last about a year. When a refresh token finally expires, the connection just needs to be redone via the same "Connect" button -- no code changes needed.
- **API details can change.** This integration was built against TikTok's documented v2 endpoints at the time of writing. If a call starts failing outright (not just an empty/restricted result), check [developers.tiktok.com's current docs](https://developers.tiktok.com/doc/overview) in case something shifted.

## Disconnecting

`/admin/integrations/tiktok` also has a **Disconnect** button -- this just deletes the stored connection (no video/post history is affected on TikTok's side). Explore's TikTok row simply stops appearing until reconnected.
