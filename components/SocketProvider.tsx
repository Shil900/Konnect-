"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { io, type Socket } from "socket.io-client";

type SocketContextValue = {
  socket: Socket | null;
  onlineUserIds: Set<string>;
};

const SocketContext = createContext<SocketContextValue>({
  socket: null,
  onlineUserIds: new Set(),
});

// One Socket.io connection for the whole app, created once a session
// exists and torn down on sign-out. The server authenticates the
// connection itself by decoding the same NextAuth JWT cookie every other
// request uses (see server.ts) -- nothing here claims a user id, it's
// just along for the ride. Everything downstream (live messages, live
// notifications, typing, online status) reads from this one socket via
// useSocket()/useOnlineUsers() instead of opening its own connection.
export default function SocketProvider({ children }: { children: React.ReactNode }) {
  const { status } = useSession();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(new Set());
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    if (status !== "authenticated") {
      socketRef.current?.disconnect();
      socketRef.current = null;
      setSocket(null);
      setOnlineUserIds(new Set());
      return;
    }

    const s = io({ path: "/socket.io" });
    socketRef.current = s;
    setSocket(s);

    s.on("presence:sync", (userIds: string[]) => {
      setOnlineUserIds(new Set(userIds));
    });
    s.on("presence:update", ({ userId, online }: { userId: string; online: boolean }) => {
      setOnlineUserIds((prev) => {
        const next = new Set(prev);
        if (online) next.add(userId);
        else next.delete(userId);
        return next;
      });
    });

    return () => {
      s.disconnect();
      socketRef.current = null;
    };
  }, [status]);

  return (
    <SocketContext.Provider value={{ socket, onlineUserIds }}>{children}</SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext).socket;
}

export function useOnlineUsers() {
  return useContext(SocketContext).onlineUserIds;
}
