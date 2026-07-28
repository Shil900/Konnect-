"use client";

import { useEffect, useState } from "react";
import { useSocket } from "./SocketProvider";

// Nav renders the initial unread count server-side (so it's correct on
// first paint with no flash), then this client component bumps it live
// as new notifications arrive over the socket -- no polling, no manual
// page refresh needed to see the badge update while you're elsewhere in
// the app.
export default function NotificationBadge({ initialCount }: { initialCount: number }) {
  const socket = useSocket();
  const [count, setCount] = useState(initialCount);

  useEffect(() => {
    setCount(initialCount);
  }, [initialCount]);

  useEffect(() => {
    if (!socket) return;
    function onNotification() {
      setCount((c) => c + 1);
    }
    socket.on("notification:new", onNotification);
    return () => {
      socket.off("notification:new", onNotification);
    };
  }, [socket]);

  if (count <= 0) return null;

  return (
    <span className="ml-auto bg-accent text-white text-[11px] font-semibold rounded-full min-w-[18px] h-[18px] px-1 flex items-center justify-center">
      {count > 9 ? "9+" : count}
    </span>
  );
}
