"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Avatar from "./Avatar";
import PresenceDot from "./PresenceDot";
import { useSocket } from "./SocketProvider";

export type ConversationSummary = {
  id: string;
  isGroup: boolean;
  name: string | null; // group chats only
  memberCount: number | null; // group chats only
  other: {
    id: string;
    name: string;
    avatarUrl: string | null;
    avatarInitials: string | null;
  } | null;
  lastMessage: string | null;
  lastMessageAt: string | null; // ISO, or null if no messages yet
  lastSenderId: string | null;
  unread: boolean;
};

// Group chats don't have a single "other person" to show a photo for, so
// they get a generic channel glyph instead of an Avatar.
function GroupAvatar() {
  return (
    <div className="w-11 h-11 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 shrink-0">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
        <path d="M17 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 5 18.5V20" />
        <circle cx="9.5" cy="8" r="3" />
        <path d="M16 14.5A3 3 0 0 1 19 17.5V20" />
        <circle cx="16.5" cy="7.5" r="2.3" />
      </svg>
    </div>
  );
}

function timeAgo(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 60) return `${mins}m`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.round(hours / 24)}d`;
}

// Every participant is auto-joined to their own `user:<id>` room (see
// server.ts), so this list can live-update -- reordering and refreshing
// previews -- for any conversation the signed-in user is part of, without
// having to join every conversation's room up front just to watch the
// inbox. If a `conversation:update` arrives for a thread this page hasn't
// seen before (a brand new conversation someone just started), we don't
// have that person's name/avatar client-side, so we fall back to a full
// server refresh rather than guessing.
export default function ConversationList({
  initial,
  currentUserId,
}: {
  initial: ConversationSummary[];
  currentUserId: string;
}) {
  const socket = useSocket();
  const router = useRouter();
  const [conversations, setConversations] = useState(initial);

  useEffect(() => {
    setConversations(initial);
  }, [initial]);

  useEffect(() => {
    if (!socket) return;

    function onUpdate(update: {
      conversationId: string;
      lastMessage: string;
      senderId: string;
      createdAt: string;
    }) {
      setConversations((prev) => {
        const exists = prev.some((c) => c.id === update.conversationId);
        if (!exists) {
          router.refresh();
          return prev;
        }
        const next = prev.map((c) =>
          c.id === update.conversationId
            ? {
                ...c,
                lastMessage: update.lastMessage,
                lastMessageAt: update.createdAt,
                lastSenderId: update.senderId,
                unread: update.senderId !== currentUserId,
              }
            : c
        );
        next.sort((a, b) => {
          const at = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
          const bt = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
          return bt - at;
        });
        return next;
      });
    }

    socket.on("conversation:update", onUpdate);
    return () => {
      socket.off("conversation:update", onUpdate);
    };
  }, [socket, currentUserId, router]);

  if (conversations.length === 0) {
    return <p className="text-sm text-gray-400">No conversations yet -- start one above.</p>;
  }

  return (
    <div className="flex flex-col gap-1">
      {conversations.map((c) => (
        <Link
          key={c.id}
          href={`/messages/${c.id}`}
          className="flex items-center gap-3 bg-white border border-gray-200 rounded-2xl p-3 hover:shadow-sm transition-shadow"
        >
          <div className="relative shrink-0">
            {c.isGroup ? (
              <GroupAvatar />
            ) : (
              <>
                <Avatar url={c.other?.avatarUrl} initials={c.other?.avatarInitials} size={44} />
                {c.other?.id && (
                  <PresenceDot userId={c.other.id} className="absolute -bottom-0.5 -right-0.5 w-3 h-3" />
                )}
              </>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className={`text-sm truncate ${c.unread ? "font-semibold" : "font-medium"}`}>
                {c.isGroup ? c.name ?? "Group chat" : c.other?.name ?? "Conversation"}
                {c.isGroup && c.memberCount && (
                  <span className="text-xs text-gray-400 font-normal"> · {c.memberCount} members</span>
                )}
              </p>
              {c.lastMessageAt && (
                <span className="text-xs text-gray-400 shrink-0">{timeAgo(c.lastMessageAt)}</span>
              )}
            </div>
            <p className={`text-sm truncate ${c.unread ? "text-gray-900 font-medium" : "text-gray-500"}`}>
              {c.lastMessage
                ? `${c.lastSenderId === currentUserId ? "You: " : ""}${c.lastMessage}`
                : "No messages yet"}
            </p>
          </div>
          {c.unread && <span className="w-2.5 h-2.5 rounded-full bg-accent shrink-0" />}
        </Link>
      ))}
    </div>
  );
}
