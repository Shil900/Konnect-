import type { Server as SocketIOServer } from "socket.io";

// server.ts stashes the running Socket.io instance on `global` once at
// startup (see the comment there for why that's safe with a custom
// server). API routes import this helper instead of touching `global`
// directly, and everything degrades gracefully (no-op) if for some reason
// io isn't up yet -- a route should never 500 just because a push
// notification couldn't be delivered live.
const globalForIO = global as unknown as { io?: SocketIOServer };

export function getIO(): SocketIOServer | null {
  return globalForIO.io ?? null;
}
