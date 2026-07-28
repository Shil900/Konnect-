"use client";

import { useOnlineUsers } from "./SocketProvider";

// A small green/gray dot reflecting whether `userId` currently has a live
// Socket.io connection anywhere in the app. Meant to be dropped next to a
// name or overlaid on the corner of an Avatar.
export default function PresenceDot({
  userId,
  className = "",
}: {
  userId: string;
  className?: string;
}) {
  const onlineUserIds = useOnlineUsers();
  const online = onlineUserIds.has(userId);

  return (
    <span
      title={online ? "Online" : "Offline"}
      className={`inline-block rounded-full border-2 border-white ${
        online ? "bg-emerald-500" : "bg-gray-300"
      } ${className}`}
    />
  );
}
