"use client";

import { useState } from "react";

type UserOption = { id: string; name: string; title: string | null };

// Picks a colleague and sends them the meeting link as a direct message --
// reuses the same conversation find-or-create + send-message API the
// Messages feature already has, so the invite shows up as a normal DM
// the recipient can click straight into.
export default function InviteToMeetingButton({
  users,
  roomCode,
  meetingLabel,
}: {
  users: UserOption[];
  roomCode: string;
  meetingLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const [sendingTo, setSendingTo] = useState<string | null>(null);
  const [invited, setInvited] = useState<Set<string>>(new Set());

  async function invite(userId: string) {
    if (sendingTo) return;
    setSendingTo(userId);
    try {
      const meetingUrl = `${window.location.origin}/meetings/${roomCode}`;
      const convRes = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      if (!convRes.ok) return;
      const { id: conversationId } = await convRes.json();
      await fetch(`/api/conversations/${conversationId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: `Join my meeting "${meetingLabel}": ${meetingUrl}`,
        }),
      });
      setInvited((prev) => new Set(prev).add(userId));
    } finally {
      setSendingTo(null);
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((o) => !o);
        }}
        className="text-xs text-accent border border-gray-200 rounded-full px-3 py-1.5 hover:bg-gray-50 transition-colors whitespace-nowrap"
      >
        Invite
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(false); }} />
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute right-0 mt-2 w-64 max-h-72 overflow-y-auto bg-white border border-gray-200 rounded-xl shadow-lg p-2 z-20"
          >
            <p className="text-xs text-gray-400 px-2 pb-1">Send the invite link as a message</p>
            {users.length === 0 && (
              <p className="text-xs text-gray-400 px-2 py-2">No one else to invite.</p>
            )}
            {users.map((u) => {
              const isInvited = invited.has(u.id);
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    invite(u.id);
                  }}
                  disabled={isInvited || sendingTo === u.id}
                  className="w-full flex items-center justify-between gap-2 text-left px-2 py-1.5 rounded-lg hover:bg-gray-50 disabled:opacity-60 text-sm"
                >
                  <span className="truncate">
                    {u.name}
                    {u.title ? <span className="text-gray-400"> · {u.title}</span> : null}
                  </span>
                  <span className="text-xs text-accent shrink-0">
                    {isInvited ? "Sent ✓" : sendingTo === u.id ? "..." : "Invite"}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
