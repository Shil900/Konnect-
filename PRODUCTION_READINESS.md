# Production readiness checklist

What's actually done vs. what still needs a real decision or real
credentials from someone at KenGen before this can go live. Everything
in "Done" is code/config that ships as-is. Everything in "Needs your
action" requires something only you can provide (an account, a
credential, a real infrastructure choice) -- I can't create these for you.

## Done (code + config, ships as-is)

- Full feature set: feed, groups/directory, messaging, meetings (video/audio/screen share, chat, polls, whiteboard, breakout rooms, attendance), events, polls, birthdays/anniversaries, emergency alerts, innovation ideas, training/e-learning with certificates, document library, real-time notifications, settings (privacy/notifications/appearance/communication/region/accessibility/data/security).
- Real 2FA (TOTP), real login history + trusted devices + "sign out of all devices", rate limiting on sign-in/2FA/registration.
- Security audit pass: fixed a stored-XSS upload gap, a private-group data leak, several IDOR issues, missing auth checks, consolidated duplicate admin-check logic, input validation/length caps.
- Security headers + CSP (`next.config.js`), `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` for camera/mic/screen-share.
- Health check endpoint (`/api/health`) for your platform's health monitoring.
- Fails fast (refuses to boot) in production if `DATABASE_URL`/`NEXTAUTH_SECRET`/`NEXTAUTH_URL` are missing, or if `NEXTAUTH_SECRET` is still the example placeholder.
- Dockerfile + `.dockerignore` for Railway/Render/Fly-style deploys.
- Git repository initialized with a proper `.gitignore` (previously this project had no version control at all).
- Schema switched to Postgres (from the zero-setup SQLite default).
- Real SSO code (Google Workspace, Microsoft Entra) wired and gated behind env vars -- currently inactive since no real credentials are set.
- Real TikTok connection code wired and gated behind env vars -- currently inactive since no real account is connected.

## Needs your action before real launch

1. **Provision a real Postgres database** and set `DATABASE_URL` to it (you said you'd handle this yourself -- see `POSTGRES_MIGRATION.md`). Run `npx prisma db push` + `npx prisma db seed` against it once, before first traffic.
2. **Generate and set a real `NEXTAUTH_SECRET`.** I generated one for you in chat (not written to any file, since it shouldn't live in version control) -- paste it directly into your hosting platform's environment variable settings.
3. **Set `NEXTAUTH_URL` to your real public HTTPS domain.** Several cookies and the CSP depend on this being correct and being `https://`.
4. **Decide on SMTP** for the signup verification email -- pick a provider (Gmail app password, Microsoft 365, or whatever KenGen IT provides) and set `SMTP_*`. Without this, new employees can't complete signup via the demo email flow (real SSO, once set up, doesn't need this).
5. **Decide on real SSO** (optional) -- if you want "Continue with Google Workspace"/"Continue with Microsoft Entra" live, someone with admin access to those needs to register the app per `SSO_SETUP.md`.
6. **Decide on the TikTok connection** (optional) -- someone with access to @kengenkenya needs to register a TikTok Developer app per `TIKTOK_SETUP.md`, and note the posting feature only works once deployed with a real public URL (not localhost).
7. **Pick and configure your hosting platform** (you said Railway/Render/Fly) and attach a **persistent volume** for `public/uploads` (you said local disk on a persistent volume, not object storage) -- see `DEPLOYMENT.md` step 3. Without this, uploaded files vanish on every redeploy.
8. **Keep it to exactly one instance/replica.** Don't turn on autoscaling. See `DEPLOYMENT.md`'s explanation of why (Socket.io presence, rate limiting, and the reminder/celebration schedulers are all in-process/in-memory).
9. **Review `prisma/seed.ts` before seeding production.** It creates demo employees, sample posts, etc. -- fine for a staging/demo environment, probably not what you want auto-created in the real production database. Either edit it down to just what you actually want pre-populated (departments, an initial admin account), or skip `db seed` entirely and create the first real admin account by hand.
10. **No automated test suite exists.** Verification throughout this build has been TypeScript type-checking (`tsc --noEmit`) plus manual live-browser checks after each change, not real unit/integration tests. Consider whether that's acceptable for launch or whether you want test coverage added first, especially around auth, payments-adjacent flows (there are none currently), and the meeting/messaging real-time paths.
11. **This hasn't been through a real production build or real deployment anywhere.** `npx tsc --noEmit` is clean, but I couldn't run `npm run build` (`next build`) or build the Docker image in this environment -- do both once, before your first real deploy, and fix anything that surfaces (see `PRODUCTION_READINESS.md` verification notes below for exactly what I could and couldn't check).

## What I verified vs. couldn't verify from here

- ✅ `npx tsc --noEmit` -- clean (aside from one pre-existing, unrelated implicit-`any` warning that predates all of this).
- ✅ Live-browser checks throughout the build (Explore, Settings, Meetings, the new TikTok admin page, etc.) via a real running dev server.
- ❌ `npm run build` (`next build`) -- not run in this pass; run it yourself before deploying and fix anything it surfaces.
- ❌ Docker build -- no Docker available in this environment; the `Dockerfile` is written to standard patterns for this stack but is unverified. Run `docker build .` yourself, or let your hosting platform build it, and watch the first build's logs closely.
- ❌ Anything requiring real external credentials (Postgres, SMTP, Google/Azure OAuth, TikTok) -- all gated behind env vars and untestable without the real thing.
