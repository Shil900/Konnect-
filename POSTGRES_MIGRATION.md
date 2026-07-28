# Moving off SQLite onto Postgres

`prisma/schema.prisma` now declares `provider = "postgresql"`. This repo has
never used `prisma migrate` (only `prisma db push`), so there's no SQLite
migration history to convert -- you're just pointing Prisma at a fresh
Postgres database and pushing the current schema onto it. No other code
changes are required: there are no raw SQL queries anywhere in the app, and
no SQLite-specific column types in the schema.

Your current `.env` still points at the local SQLite file
(`DATABASE_URL="file:./dev.db"`) so your app keeps running as-is until you
do the steps below -- nothing breaks by pulling this change alone.

## 1. Get a Postgres database

Pick whichever is easiest for you:

- **Local install** (Mac): `brew install postgresql@16 && brew services start postgresql@16`, then `createdb kengen_connect`.
- **Docker**: `docker run --name kengen-pg -e POSTGRES_PASSWORD=devpassword -e POSTGRES_DB=kengen_connect -p 5432:5432 -d postgres:16`
- **Hosted free tier** (no local install, works for production too): Neon, Supabase, or Railway all give you a `postgresql://...` connection string in under a minute.

## 2. Update `.env`

Replace the `DATABASE_URL` line with your real connection string, e.g.:

```
DATABASE_URL="postgresql://postgres:devpassword@localhost:5432/kengen_connect"
```

(For a hosted provider, paste the connection string they give you -- usually includes `?sslmode=require`.)

## 3. Push the schema and regenerate the client

```bash
npx prisma db push
npx prisma generate
```

This creates every table fresh on the new Postgres database from the current schema. There's nothing to "migrate" from SQLite structurally.

## 4. Re-seed data

Your existing SQLite data in `dev.db` (seeded demo employees, posts, groups, etc.) does **not** carry over automatically -- Postgres starts empty. Re-run the seed script to repopulate it with the same demo data:

```bash
npm run db:seed
```

If you specifically need to carry over real data you created by hand (not just seed data), say so and I can write a one-off script that reads from the SQLite file and writes it into Postgres before you decommission `dev.db`.

## 5. Restart

```bash
lsof -ti:3000 | xargs kill -9
rm -rf .next
npm run dev
```

## Notes

- `lib/meetingHelpers.ts`'s `inviteUsersToMeeting` manually filters out existing invites before `createMany` instead of using Prisma's `skipDuplicates` -- that was a SQLite limitation workaround, but it works identically on Postgres, so it's left as-is (correct either way, just not the most concise form).
- Several JSON-shaped fields (course modules, poll options metadata, etc.) are stored as `String` with manual `JSON.stringify`/`JSON.parse` rather than Prisma's native `Json` type -- this was also a SQLite compatibility fix (see the earlier "Fix P1012" work). Postgres does support native `Json`, but converting these now would touch a lot of call sites for no functional benefit, so it's left as-is unless you want that follow-up.
- Once you're confident everything works against Postgres, you can delete `prisma/dev.db` and drop `dev.db` references from `.gitignore` if present.
