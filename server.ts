// Custom Node server wrapping Next.js so a single process can also host a
// real Socket.io server. Next's own `next dev`/`next start` don't leave any
// room to attach a websocket server, so this replaces them -- `npm run dev`
// and `npm run start` now boot this file (via `tsx`) instead. Next's own
// page routing, API routes, and fast refresh all work exactly the same;
// this just wraps them in a plain http.Server that Socket.io can share.
import { createServer } from "http";
import next from "next";
import { Server as SocketIOServer } from "socket.io";
import { getToken } from "next-auth/jwt";
// Relative import, not the "@/" alias -- this file runs directly via
// `tsx` (see package.json), not through Next's own bundler, and isn't
// guaranteed to resolve tsconfig path aliases the same way.
import { sweepDueReminders } from "./lib/meetingScheduler";
import { sweepCelebrations } from "./lib/celebrationScheduler";

const dev = process.env.NODE_ENV !== "production";
const port = parseInt(process.env.PORT || "3000", 10);

// Fail loudly and immediately in production rather than booting into a
// broken or insecure state -- a missing DATABASE_URL/NEXTAUTH_URL would
// otherwise surface as confusing runtime errors on the first request
// instead of an obvious startup failure, and a left-in placeholder
// NEXTAUTH_SECRET would silently mean anyone can forge a valid session.
if (!dev) {
  const missing = ["DATABASE_URL", "NEXTAUTH_SECRET", "NEXTAUTH_URL"].filter((k) => !process.env[k]);
  if (missing.length > 0) {
    console.error(`Missing required environment variable(s) for production: ${missing.join(", ")}`);
    process.exit(1);
  }
  if (process.env.NEXTAUTH_SECRET === "replace-with-a-random-string") {
    console.error(
      "NEXTAUTH_SECRET is still the placeholder value from .env.example -- generate a real one (e.g. `openssl rand -base64 32`) before running in production."
    );
    process.exit(1);
  }
}

// getToken() expects a req shaped like Next's own (headers + a parsed
// `cookies` object) -- the raw Node IncomingMessage a socket handshake
// carries only has the unparsed `cookie` header string, so we parse it
// ourselves rather than pulling in a whole cookie-parsing dependency for
// one line of work.
function parseCookies(header?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (!key) continue;
    const value = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(value);
    } catch {
      out[key] = value;
    }
  }
  return out;
}

const app = next({ dev });
const handle = app.getRequestHandler();

// Tracks who's currently connected: userId -> set of socket ids (a person
// can have the app open in more than one tab, so we only announce
// "offline" once every socket for that user has disconnected).
const onlineUsers = new Map<string, Set<string>>();

app.prepare().then(() => {
  const httpServer = createServer((req, res) => handle(req, res));

  const io = new SocketIOServer(httpServer, {
    path: "/socket.io",
  });

  // Authenticate every socket the same way the rest of the app trusts
  // requests -- by decoding the NextAuth session JWT cookie server-side.
  // We never take a client-claimed user id at face value (same principle
  // as requireAdmin() for the REST API).
  io.use(async (socket, next) => {
    try {
      const cookies = parseCookies(socket.request.headers.cookie);
      const token = await getToken({
        req: { headers: socket.request.headers, cookies } as any,
        secret: process.env.NEXTAUTH_SECRET,
      });
      const userId = (token as any)?.userId as string | undefined;
      if (!userId) {
        next(new Error("Unauthorized"));
        return;
      }
      socket.data.userId = userId;
      next();
    } catch {
      next(new Error("Unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    const userId = socket.data.userId as string;

    // Every socket automatically joins its own personal room -- this is
    // how notification pushes and cross-conversation inbox updates reach
    // a user without them having to join a room per conversation first.
    socket.join(`user:${userId}`);

    const sockets = onlineUsers.get(userId) ?? new Set<string>();
    const wasOffline = sockets.size === 0;
    sockets.add(socket.id);
    onlineUsers.set(userId, sockets);

    // Bring the new connection up to speed on who else is online, then
    // (only if this was their first tab) tell everyone else they joined.
    socket.emit("presence:sync", Array.from(onlineUsers.keys()));
    if (wasOffline) {
      socket.broadcast.emit("presence:update", { userId, online: true });
    }

    socket.on("conversation:join", (conversationId: string) => {
      if (typeof conversationId === "string") socket.join(`conversation:${conversationId}`);
    });
    socket.on("conversation:leave", (conversationId: string) => {
      if (typeof conversationId === "string") socket.leave(`conversation:${conversationId}`);
    });

    // In-meeting chat/polls/reactions/whiteboard push through this room.
    // WebRTC's own offer/answer/ICE signaling stays on the existing
    // MeetingSignal polling table -- this is only for the newer,
    // lower-stakes real-time extras layered on top of a call.
    socket.on("meeting:join", (meetingId: string) => {
      if (typeof meetingId === "string") socket.join(`meeting:${meetingId}`);
    });
    socket.on("meeting:leave", (meetingId: string) => {
      if (typeof meetingId === "string") socket.leave(`meeting:${meetingId}`);
    });
    // Ephemeral whiteboard strokes -- not persisted (see MeetingRoom's
    // "Save" button, which exports the canvas as an image instead), so
    // this is a plain broadcast rather than a DB-backed API route.
    socket.on("meeting:whiteboard", (data: { meetingId: string; op: unknown }) => {
      if (!data || typeof data.meetingId !== "string") return;
      socket.to(`meeting:${data.meetingId}`).emit("meeting:whiteboard", { ...data, userId });
    });

    socket.on("typing:start", (conversationId: string) => {
      if (typeof conversationId !== "string") return;
      socket.to(`conversation:${conversationId}`).emit("typing:update", {
        conversationId,
        userId,
        typing: true,
      });
    });
    socket.on("typing:stop", (conversationId: string) => {
      if (typeof conversationId !== "string") return;
      socket.to(`conversation:${conversationId}`).emit("typing:update", {
        conversationId,
        userId,
        typing: false,
      });
    });

    socket.on("disconnect", () => {
      const set = onlineUsers.get(userId);
      if (!set) return;
      set.delete(socket.id);
      if (set.size === 0) {
        onlineUsers.delete(userId);
        socket.broadcast.emit("presence:update", { userId, online: false });
      }
    });
  });

  // Custom server = one long-lived Node process, so a plain global works
  // as the bridge between this file and the API route handlers that want
  // to push events (see lib/socketServer.ts) -- no separate pub/sub needed.
  (global as unknown as { io: SocketIOServer }).io = io;

  // Safety net for "meeting starts in 15 minutes" reminders -- catches
  // anything a fresh in-memory setTimeout would've missed because the
  // process just (re)started. Runs once immediately, then every minute.
  sweepDueReminders().catch((err) => console.error("Meeting reminder sweep failed:", err));
  setInterval(() => {
    sweepDueReminders().catch((err) => console.error("Meeting reminder sweep failed:", err));
  }, 60 * 1000);

  // Birthday/anniversary shoutouts -- only actually sends once per person
  // per day (see celebrationNotifiedOn dedupe in the sweep itself), so
  // running this every few hours just catches a server restart without
  // needing a real cron job.
  sweepCelebrations().catch((err) => console.error("Celebration sweep failed:", err));
  setInterval(() => {
    sweepCelebrations().catch((err) => console.error("Celebration sweep failed:", err));
  }, 6 * 60 * 60 * 1000);

  httpServer.listen(port, () => {
    console.log(`> KenGen Connect ready on http://localhost:${port}`);
  });
});
