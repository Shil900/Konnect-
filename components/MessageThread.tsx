"use client";

import { useEffect, useRef, useState } from "react";
import { useSocket } from "./SocketProvider";

type Msg = {
  id: string;
  content: string;
  createdAt: string;
  senderId: string;
  sender: { name: string; avatarInitials: string | null };
};

const TYPING_STOP_DELAY = 2000;

// Message content is plain text (e.g. a meeting invite link), but without
// this it's inert -- the recipient has to select-and-copy it, and easily
// grabs surrounding text along with it (which breaks pasting into Join
// Meeting, see JoinMeetingForm.tsx). Rendering http(s) links as real
// anchors means there's usually no copy-pasting needed at all.
function linkify(text: string) {
  const parts = text.split(/(https?:\/\/\S+)/g);
  return parts.map((part, i) =>
    /^https?:\/\/\S+$/.test(part) ? (
      <a
        key={i}
        href={part}
        target="_blank"
        rel="noopener noreferrer"
        className="underline break-all"
      >
        {part}
      </a>
    ) : (
      <span key={i}>{part}</span>
    )
  );
}

// Real-time thread: messages arrive over the shared Socket.io connection
// (joins a room scoped to this conversation) instead of being polled for.
// The sender's own message is added optimistically on send and then
// deduped against the socket echo by id, so it shows up instantly either
// way even if the socket briefly reconnects.
export default function MessageThread({
  conversationId,
  currentUserId,
  initialMessages,
}: {
  conversationId: string;
  currentUserId: string;
  initialMessages: Msg[];
}) {
  const socket = useSocket();
  const [messages, setMessages] = useState<Msg[]>(initialMessages);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [otherTyping, setOtherTyping] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const typingStopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!socket) return;

    socket.emit("conversation:join", conversationId);

    function onMessage(msg: Msg) {
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
    }
    function onTyping({
      userId,
      typing,
    }: {
      conversationId: string;
      userId: string;
      typing: boolean;
    }) {
      if (userId === currentUserId) return; // never show your own typing back to you
      setOtherTyping(typing);
    }

    socket.on("message:new", onMessage);
    socket.on("typing:update", onTyping);

    return () => {
      socket.emit("conversation:leave", conversationId);
      socket.off("message:new", onMessage);
      socket.off("typing:update", onTyping);
    };
  }, [socket, conversationId, currentUserId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  function handleTextChange(value: string) {
    setText(value);
    if (!socket) return;

    socket.emit("typing:start", conversationId);
    if (typingStopTimer.current) clearTimeout(typingStopTimer.current);
    typingStopTimer.current = setTimeout(() => {
      socket.emit("typing:stop", conversationId);
    }, TYPING_STOP_DELAY);
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);

    if (typingStopTimer.current) clearTimeout(typingStopTimer.current);
    socket?.emit("typing:stop", conversationId);

    try {
      const res = await fetch(`/api/conversations/${conversationId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: text }),
      });
      if (res.ok) {
        const msg = await res.json();
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
        setText("");
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex flex-col flex-1 min-h-[420px]">
      <div className="flex-1 overflow-y-auto flex flex-col gap-2 py-3">
        {messages.length === 0 && (
          <p className="text-sm text-gray-400 text-center mt-8">No messages yet -- say hello.</p>
        )}
        {messages.map((m) => {
          const mine = m.senderId === currentUserId;
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[70%] rounded-2xl px-3.5 py-2 text-sm ${
                  mine ? "bg-accent text-white" : "bg-gray-100 text-gray-800"
                }`}
              >
                {!mine && <p className="text-xs font-medium mb-0.5 opacity-70">{m.sender.name}</p>}
                <p className="whitespace-pre-wrap">{linkify(m.content)}</p>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
      <div className="h-4 -mb-1">
        {otherTyping && <p className="text-xs text-gray-400 px-1">typing...</p>}
      </div>
      <form onSubmit={send} className="flex gap-2 border-t border-gray-100 pt-3">
        <input
          value={text}
          onChange={(e) => handleTextChange(e.target.value)}
          placeholder="Write a message..."
          className="flex-1 border border-gray-200 rounded-full px-4 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={sending || !text.trim()}
          className="bg-accent text-white rounded-full px-5 py-2 text-sm font-semibold disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </div>
  );
}
