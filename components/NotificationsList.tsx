"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSocket } from "./SocketProvider";

type Notif = {
  id: string;
  type: string;
  message: string;
  link?: string | null;
  read: boolean;
  createdAt: string;
};

const iconFor: Record<string, string> = {
  like: "♥",
  comment: "💬",
  mention: "@",
  announcement: "📣",
  event: "📅",
  group: "👥",
  message: "✉️",
  meeting: "🎥",
  poll: "📊",
  idea: "💡",
  admin: "🛠",
  celebration: "🎉",
  security: "🔒",
};

function timeAgo(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

export default function NotificationsList({ initial }: { initial: Notif[] }) {
  const router = useRouter();
  const socket = useSocket();
  const [items, setItems] = useState(initial);
  const unreadCount = items.filter((n) => !n.read).length;

  useEffect(() => {
    if (!socket) return;
    function onNotification(n: Notif) {
      setItems((prev) => (prev.some((existing) => existing.id === n.id) ? prev : [n, ...prev]));
    }
    socket.on("notification:new", onNotification);
    return () => {
      socket.off("notification:new", onNotification);
    };
  }, [socket]);

  async function markRead(id: string) {
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    }).catch(() => {});
    router.refresh();
  }

  function handleClick(n: Notif) {
    if (!n.read) markRead(n.id);
    if (n.link) router.push(n.link);
  }

  async function markAllRead() {
    setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ all: true }),
    }).catch(() => {});
    router.refresh();
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs text-gray-400">
          {unreadCount} unread of {items.length}
        </p>
        {unreadCount > 0 && (
          <button onClick={markAllRead} className="text-xs text-accent hover:underline">
            Mark all as read
          </button>
        )}
      </div>

      <div className="bg-white border border-gray-200 rounded-xl divide-y divide-gray-100 overflow-hidden">
        {items.length === 0 && (
          <p className="text-sm text-gray-400 p-4">No notifications yet.</p>
        )}
        {items.map((n) => (
          <button
            key={n.id}
            onClick={() => handleClick(n)}
            className={`w-full text-left flex gap-3 items-start p-4 hover:bg-gray-50 transition-colors ${
              !n.read ? "bg-blue-50/40" : ""
            }`}
          >
            <span className="text-gray-500 shrink-0">{iconFor[n.type] ?? "•"}</span>
            <div className="min-w-0 flex-1">
              <p className="text-sm">{n.message}</p>
              <p className="text-xs text-gray-400 mt-0.5">{timeAgo(n.createdAt)}</p>
            </div>
            {!n.read && <span className="w-2 h-2 rounded-full bg-accent shrink-0 mt-1.5" />}
          </button>
        ))}
      </div>
    </div>
  );
}
