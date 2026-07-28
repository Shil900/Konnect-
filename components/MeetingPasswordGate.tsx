"use client";

import { useState, FormEvent } from "react";
import MeetingRoom from "./MeetingRoom";

type InviteUser = { id: string; name: string; title: string | null };

// Sits in front of MeetingRoom so the password prompt appears *before* the
// browser asks for camera/mic access. This is a UX gate only -- the real
// join route re-checks the password server-side too, so it can't be
// bypassed by skipping this screen.
export default function MeetingPasswordGate(props: {
  meetingId: string;
  roomCode: string;
  title?: string | null;
  currentUserId: string;
  currentUserName: string;
  currentUserInitials: string;
  inviteUsers?: InviteUser[];
  isHost: boolean;
  hasPassword: boolean;
  parentRoomCode?: string | null;
}) {
  const { hasPassword, ...roomProps } = props;
  const [unlocked, setUnlocked] = useState(!hasPassword);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setChecking(true);
    setError("");
    const res = await fetch(`/api/meetings/${props.meetingId}/check-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    setChecking(false);
    if (res.ok) {
      setUnlocked(true);
    } else {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Incorrect password.");
    }
  }

  if (unlocked) {
    return <MeetingRoom {...roomProps} joinPassword={password} />;
  }

  return (
    <div className="max-w-sm mx-auto mt-24 bg-white border border-gray-200 rounded-2xl p-6 text-center">
      <p className="text-lg font-semibold mb-1">This meeting is password protected</p>
      <p className="text-sm text-gray-500 mb-4">Ask the host for the meeting password.</p>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Meeting password"
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm"
          autoFocus
        />
        {error && <p className="text-xs text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={checking}
          className="bg-accent text-white rounded-full py-2 text-sm font-semibold disabled:opacity-50"
        >
          {checking ? "Checking..." : "Join meeting"}
        </button>
      </form>
    </div>
  );
}
