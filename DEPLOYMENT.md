# Deploying KenGen Connect (Railway / Render / Fly.io)

This app is **not** a plain Next.js app you can deploy serverlessly (e.g.
to Vercel) -- `server.ts` runs a custom Node process wrapping Next.js so
it can also host a real Socket.io server, in-process schedulers (meeting
reminders, birthday shoutouts), and an in-memory rate limiter. All three
of those need **one single, long-lived Node process**, not a serverless
function. Railway, Render, and Fly.io (and similar "run a container/Node
process" platforms) all support this; a purely serverless host does not.

## Hard requirement: exactly one instance/replica

Do not enable autoscaling or run more than one replica of this app.

- **Socket.io** presence/rooms live in that one process's memory (`server.ts`'s `onlineUsers` map, the `io` instance). A second replica would have its own separate set of connected users, so people on different replicas would silently stop seeing each other's live messages/presence/meeting events.
- **Rate limiting** (`lib/rateLimit.ts`) is an in-memory `Map`. With 2 replicas, an attacker (or a real user's honest retries) gets effectively double the allowed attempts, split across whichever replica they happen to hit.
- **The reminder/celebration schedulers** in `server.ts` run on a `setInterval` inside the process. Multiple replicas would each run them independently, sending duplicate notifications/emails.

If you eventually need to scale beyond one instance, that requires real infrastructure changes first: a Socket.io Redis adapter, moving rate limiting to Redis, and moving the schedulers to a real cron/queue system running once centrally, not inside the web process. None of that exists yet -- don't scale replicas until it does.

## 1. Required environment variables

Set these on your platform (not in a committed file):

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | Yes | Real `postgresql://...` connection string. See `POSTGRES_MIGRATION.md`. |
| `NEXTAUTH_SECRET` | Yes | Random secret, e.g. `openssl rand -base64 32`. Never reuse the placeholder from `.env.example` -- `server.ts` now refuses to boot in production if you do. |
| `NEXTAUTH_URL` | Yes | Your real public URL, e.g. `https://connect.kengen.co.ke`. Must be `https://` -- several cookies (session, TikTok OAuth state) and the CSP are conditioned on this. |
| `NEXT_PUBLIC_COMPANY_NAME`, `NEXT_PUBLIC_PRODUCT_NAME`, `NEXT_PUBLIC_COMPANY_EMAIL_DOMAIN` | Recommended | Branding + the domain restriction for sign-in. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Recommended | Without these, the 6-digit signup verification code can't be emailed. See `.env.example`'s comments. |
| `GOOGLE_CLIENT_ID`/`SECRET`, `AZURE_AD_CLIENT_ID`/`SECRET`/`TENANT_ID` | Optional | Real SSO. See `SSO_SETUP.md`. |
| `TIKTOK_CLIENT_KEY`/`SECRET` | Optional | See `TIKTOK_SETUP.md`. |
| `PORT` | Usually set by the platform | `server.ts` reads it; defaults to 3000 if unset. |

## 2. Database

1. Provision a Postgres database (Railway/Render both offer a one-click Postgres addon; Fly.io has `fly postgres create`).
2. Point `DATABASE_URL` at it.
3. Before the very first real deploy, run once (from your machine, with `DATABASE_URL` pointed at the production database, or via your platform's one-off/shell command):
   ```bash
   npx prisma db push
   npx prisma db seed
   ```
   `db push` creates every table from `prisma/schema.prisma`; `db seed` populates the initial demo/starter content (departments, sample groups, etc. -- edit `prisma/seed.ts` first if you don't want the demo data in a real production instance).
4. On every later deploy where you've changed `schema.prisma`, run `npx prisma db push` again the same way before traffic hits the new code -- this repo doesn't use `prisma migrate`, so there's no automatic migration step baked into the Docker image (see the `Dockerfile`'s comment on why that's deliberate).

## 3. File uploads -- persistent volume required

Post photos/videos, documents, and course materials all save to `public/uploads/` on local disk (see `app/api/upload/route.ts`). This directory **must** be a persistent volume, not ephemeral container storage:

- **Railway**: add a Volume, mount it at `/app/public/uploads`.
- **Render**: add a Disk, mount path `/app/public/uploads`.
- **Fly.io**: `fly volumes create`, then mount it in `fly.toml` at `/app/public/uploads`.

Without this, every redeploy wipes every uploaded file, and old uploaded-image/video/document links across the app go dead.

## 4. Deploying

All three platforms can build directly from the `Dockerfile` in this repo:

- **Railway**: connect the repo, it auto-detects the `Dockerfile`. Set the env vars above in the service's Variables tab. Attach the volume (step 3). Set the health check path to `/api/health`.
- **Render**: New > Web Service > connect repo > Environment: Docker. Set env vars, add the Disk (step 3), set health check path to `/api/health`.
- **Fly.io**: `fly launch` (it'll detect the Dockerfile and generate a `fly.toml`), then `fly volumes create uploads_data` and mount it, `fly secrets set` for each env var, `fly deploy`.

## 5. After first deploy

1. Hit `/api/health` -- should return `{"status":"ok"}`. If it returns a 503, `DATABASE_URL` is wrong or the database isn't reachable from this deployment.
2. Sign up a real `@<your domain>` test account and confirm the verification email arrives (needs SMTP configured).
3. If you're using real SSO and/or TikTok, follow `SSO_SETUP.md` / `TIKTOK_SETUP.md` to finish connecting those -- both work from the running app itself (`/signin`, `/admin/integrations/tiktok`), not from anything in this deploy process.
4. Check `PRODUCTION_READINESS.md` for the full pre-launch checklist.
