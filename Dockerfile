# Single-stage build, deliberately not a slim multi-stage image --
# `npm run start` runs the custom server.ts directly via `tsx` (not a
# precompiled JS entrypoint), so the runtime needs the same devDependency
# (tsx) that the build step does. Splitting into a separate "copy only
# production deps" final stage would mean re-running `npm ci --omit=dev`
# there, which breaks postinstall's `prisma generate` (needs the `prisma`
# CLI, itself a devDependency) and drops `tsx` entirely. Correctness over
# a few hundred extra MB of image size.
#
# Not built/tested against a real Docker daemon in this environment (no
# Docker available here) -- verify with `docker build .` once you have
# Docker locally, or let Railway/Render/Fly build it directly from this
# file, before relying on it for a real deploy.
FROM node:22-slim

WORKDIR /app

# Prisma's engine binaries need OpenSSL at runtime on Debian-based images.
RUN apt-get update -y && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci

COPY . .
RUN npm run build

ENV NODE_ENV=production
EXPOSE 3000

# Run `npx prisma db push` once against your real DATABASE_URL before the
# very first deploy (or as a release/pre-deploy command if your platform
# supports one) -- this image does not do that automatically, since
# running schema changes as a side effect of every container start is
# more dangerous than doing it deliberately once. See DEPLOYMENT.md.
CMD ["npm", "run", "start"]
