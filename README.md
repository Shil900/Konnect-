# KenGen Connect

An internal social network for KenGen (Kenya Electricity Generating Company)
employees: company feed, profiles, groups, and notifications, with working
post creation, likes, and comments. Built on Next.js (App Router) + Prisma +
Tailwind, forked from a generic internal-social-network starter.

This is a detailed working prototype, not a finished production system --
see "What's not here yet" below for what's intentionally left out.

## Stack

- Next.js 14 (App Router, TypeScript)
- Prisma ORM, SQLite for local dev (swap to Postgres in production -- one
  line change, see `prisma/schema.prisma`)
- NextAuth for sessions, with a demo email-based sign-in that auto-provisions
  any address on `COMPANY_EMAIL_DOMAIN` (see `lib/auth.ts` for where to drop
  in real Google Workspace / Microsoft Entra SSO once IT provisions it)
- Tailwind CSS for styling

## What's working right now

- Sign in with any `@kengen.co.ke` address (demo auth -- see note below on
  swapping in real SSO)
- Company feed with announcements, kudos, and team updates
- **Post creation** -- the box at the top of the feed and group pages
  actually publishes to the database
- **Likes** -- click the heart on any post, it's a real toggle backed by
  `/api/posts/[id]/like`
- **Comments** -- click "N comments" to expand the thread and add your own,
  backed by `/api/posts/[id]/comments`
- Group pages (Plant Engineers, HSE Committee) with their own feed and
  member list
- Notifications list
- Profile pages, linked from every post author's name

## Getting started

```bash
npm install
cp .env.example .env
npx prisma db push       # creates the local SQLite database
npm run db:seed          # loads sample KenGen staff, posts, and groups
npm run dev
```

Visit http://localhost:3000, click "Sign in", and enter `shilton@kengen.co.ke`
(matches the seeded user) -- or any other `@kengen.co.ke` address, which
auto-creates a new account.

## Before this touches real employee data

- **Confirm the real internal email domain/format with IT.** `kengen.co.ke`
  is KenGen's public corporate domain; staff sign-in may use a different
  subdomain or an entirely different identity system. Set
  `COMPANY_EMAIL_DOMAIN` in `.env` to whatever IT confirms.
- **Swap the demo auth for real SSO** (see below) before anyone other than
  you tests this.
- **Move off SQLite to Postgres** before more than a handful of people use
  it concurrently (one-line change, see below).

## Swapping in real company SSO

`lib/auth.ts` currently uses a `CredentialsProvider` that accepts any
address on `config.emailDomain` with no password, purely so this runs
without external setup. To wire up real SSO:

1. Register an OAuth app in Google Workspace admin or Microsoft Entra
   (whichever KenGen IT uses for staff accounts).
2. Uncomment the `GoogleProvider` / `AzureADProvider` import and provider
   block in `lib/auth.ts`, and remove the `CredentialsProvider`.
3. Add the client ID/secret to `.env`.

No other page or API route needs to change -- they all read the session via
`getServerSession(authOptions)`.

## Moving to Postgres

Change `provider = "sqlite"` to `provider = "postgresql"` in
`prisma/schema.prisma`, point `DATABASE_URL` at a managed Postgres instance,
then run `npx prisma db push` (or `prisma migrate deploy` once you have real
migrations).

## Project structure

```
app/
  page.tsx                     landing page (public)
  signin/page.tsx               sign-in page
  feed/page.tsx                 home feed (protected) -- includes CreatePostForm
  profile/[id]/page.tsx         user profile (protected)
  groups/[id]/page.tsx          group page (protected) -- includes CreatePostForm
  notifications/page.tsx        notifications (protected)
  api/
    posts/route.ts               GET list posts, POST create post
    posts/[id]/like/route.ts     POST toggle like
    posts/[id]/comments/route.ts GET list comments, POST add comment
    groups/[id]/route.ts         GET a group with members + posts
    notifications/route.ts       GET list, PATCH mark read
    auth/[...nextauth]/          NextAuth handler
components/
  Nav.tsx                        left sidebar navigation (reads config.ts)
  PostCard.tsx                   post card, links author to their profile
  CreatePostForm.tsx             client component to publish a post
  LikeButton.tsx                 client component, optimistic like toggle
  CommentSection.tsx             client component, expandable comment thread
lib/
  config.ts                      company name / domain -- the only file to edit for branding
  prisma.ts                      Prisma client singleton
  auth.ts                        NextAuth config (auth options + demo provider)
prisma/
  schema.prisma                  User, Post, Comment, Like, Group, GroupMember, Notification
  seed.ts                        KenGen-themed sample data (plants, departments, groups)
```

## What's not here yet

- Search
- Media upload (images/video) and a CDN in front of them
- Real-time notifications (currently a static list, no websockets/polling)
- Group creation/joining flows (groups are seeded, not user-creatable yet)
- Content moderation tooling
- Rate limiting, input validation hardening, and automated tests
- `npm audit` currently flags known Next.js 14.2.x advisories with no fix
  available inside the 14.x line yet; plan to upgrade to Next 15/16 before
  going to production (will require re-checking App Router API changes and
  `next-auth` v4 compatibility)

## Deploying

Any Node host works (Vercel, Render, Railway, a plain VM). For a workforce
in the low thousands, a single small app server + a managed Postgres
instance + Redis for caching is comfortably enough.
