"use client";

import { useEffect, useRef, useState } from "react";
import { useSocket } from "./SocketProvider";

type ChatMessage = {
  id: string;
  senderId: string;
  senderName: string;
  senderInitials: string | null;
  content: string;
  replyToId: string | null;
  pinned: boolean;
  fileUrl: string | null;
  fileName: string | null;
  fileType: string | null;
  createdAt: string;
};

// History is fetched once on open (persisted via MeetingChatMessage);
// everything after that arrives live over the meeting's Socket.io room
// (see server.ts's "meeting:join" room + this app's chat API routes,
// which emit "meeting:chat:new"/"meeting:chat:pin-update" into it).
export default function MeetingChatPanel({
  meetingId,
  currentUserId,
  canModerate,
}: {
  meetingId: string;
  currentUserId: string;
  canModerate: boolean;
}) {
  const socket = useSocket();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch(`/api/meetings/${meetingId}/chat`)
      .then((r) => (r.ok ? r.json() : []))
      .then(setMessages)
      .catch(() => {});
  }, [meetingId]);

  useEffect(() => {
    if (!socket) return;
    const onNew = (m: ChatMessage) => setMessages((prev) => [...prev, m]);
    const onPin = ({ id, pinned }: { id: string; pinned: boolean }) =>
      setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, pinned } : m)));
    socket.on("meeting:chat:new", onNew);
    socket.on("meeting:chat:pin-update", onPin);
    return () => {
      socket.off("meeting:chat:new", onNew);
      socket.off("meeting:chat:pin-update", onPin);
    };
  }, [socket]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages]);

  async function send(fileFields?: { fileUrl: string; fileName: string; fileType: string }) {
    const content = text.trim();
    if (!content && !fileFields) return;
    setText("");
    const replyToId = replyTo?.id ?? null;
    setReplyTo(null);
    await fetch(`/api/meetings/${meetingId}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content, replyToId, ...fileFields }),
    }).catch(() => {});
  }

  async function handleFilePick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const form = new FormData();
    form.append("file", file);
    form.append("context", "meeting");
    const res = await fetch("/api/upload", { method: "POST", body: form });
    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (!res.ok) return;
    const data = await res.json();
    await send({ fileUrl: data.url, fileName: data.name, fileType: data.type });
  }

  async function togglePin(id: string) {
    await fetch(`/api/meetings/${meetingId}/chat/${id}/pin`, { method: "POST" }).catch(() => {});
  }

  const pinned = messages.filter((m) => m.pinned);

  return (
    <div className="bg-white border border-gray-200 rounded-xl mb-3 flex flex-col h-72 text-sm">
      {pinned.length > 0 && (
        <div className="border-b border-gray-100 px-3 py-2 bg-amber-50/60 text-xs">
          {pinned.map((m) => (
            <p key={m.id} className="truncate">
              📌 <span className="font-medium">{m.senderName}:</span> {m.content}
            </p>
          ))}
        </div>
      )}
      <div ref={listRef} className="flex-1 overflow-y-auto px-3 py-2 flex flex-col gap-2">
        {messages.length === 0 && <p className="text-xs text-gray-400">No messages yet -- say hello.</p>}
        {messages.map((m) => {
          const replied = m.replyToId ? messages.find((x) => x.id === m.replyToId) : null;
          return (
            <div key={m.id} className="group">
              {replied && (
                <p className="text-[11px] text-gray-400 truncate pl-2 border-l-2 border-gray-200">
                  {replied.senderName}: {replied.content}
                </p>
              )}
              <div className="flex items-start justify-between gap-2">
                <p>
                  <span className="font-semibold">{m.senderId === currentUserId ? "You" : m.senderName}</span>
                  {": "}
                  {m.content}
                  {m.fileUrl && (
                    <>
                      {" "}
                      <a href={m.fileUrl} target="_blank" rel="noopener noreferrer" className="text-accent underline">
                        {m.fileName || "attachment"}
                      </a>
                    </>
                  )}
                </p>
                <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-2 shrink-0 text-[11px] text-gray-400">
                  <button onClick={() => setReplyTo(m)} className="hover:underline">
                    Reply
                  </button>
                  {canModerate && (
                    <button onClick={() => togglePin(m.id)} className="hover:underline">
                      {m.pinned ? "Unpin" : "Pin"}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {replyTo && (
        <div className="flex items-center justify-between px-3 py-1 border-t border-gray-100 text-[11px] text-gray-500">
          Replying to {replyTo.senderName}: {replyTo.content.slice(0, 40)}
          <button onClick={() => setReplyTo(null)} className="hover:underline">
            Cancel
          </button>
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        className="flex items-center gap-2 border-t border-gray-100 p-2"
      >
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={handleFilePick}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="text-gray-500 hover:text-gray-700 disabled:opacity-50"
          aria-label="Attach file"
        >
          📎
        </button>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={uploading ? "Uploading..." : "Message everyone"}
          disabled={uploading}
          className="flex-1 border border-gray-200 rounded-full px-3 py-1.5 text-sm"
        />
        <button
          type="submit"
          disabled={uploading || !text.trim()}
          className="text-accent font-semibold disabled:opacity-40"
        >
          Send
        </button>
      </form>
    </div>
  );
}
