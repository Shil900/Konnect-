"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RECURRENCE_OPTIONS } from "@/lib/meetingConstants";

type UserOption = { id: string; name: string; title: string | null };
type GroupOption = { id: string; name: string };

// Instant meeting is the common case, so it's the only thing visible by
// default (title + one button) -- everything else (scheduling,
// recurrence, password, waiting room, invites) lives behind "Schedule a
// meeting instead" so day-to-day use isn't slowed down by a big form.
export default function NewMeetingForm({
  users,
  groups,
  isAdmin = false,
}: {
  users: UserOption[];
  groups: GroupOption[];
  isAdmin?: boolean;
}) {
  const router = useRouter();
  const [scheduling, setScheduling] = useState(false);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [recurrence, setRecurrence] = useState("");
  const [recurrenceCount, setRecurrenceCount] = useState(4);
  const [password, setPassword] = useState("");
  const [waitingRoom, setWaitingRoom] = useState(false);
  const [inviteMode, setInviteMode] = useState<"none" | "specific" | "group" | "everyone">("none");
  const [inviteUserIds, setInviteUserIds] = useState<string[]>([]);
  const [inviteGroupId, setInviteGroupId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleUser(id: string) {
    setInviteUserIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const scheduledAt = scheduling && date && time ? new Date(`${date}T${time}`).toISOString() : null;
      const res = await fetch("/api/meetings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          scheduledAt,
          password: password.trim() || undefined,
          waitingRoomEnabled: waitingRoom,
          recurrence: scheduling ? recurrence : "",
          recurrenceCount,
          inviteScope: inviteMode === "none" ? undefined : inviteMode,
          inviteUserIds: inviteMode === "specific" ? inviteUserIds : undefined,
          inviteGroupId: inviteMode === "group" ? inviteGroupId : undefined,
          // inviteMode === "everyone" needs neither -- the server resolves
          // the full employee list itself (and re-checks admin status
          // independently of anything sent here).
        }),
      });
      if (res.ok) {
        const meeting = await res.json();
        if (!scheduledAt) {
          router.push(`/meetings/${meeting.roomCode}`);
        } else {
          router.push("/meetings");
          router.refresh();
        }
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Couldn't create that meeting.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="bg-white border border-gray-200 rounded-2xl p-3 flex flex-col gap-2.5">
      <div className="flex gap-2">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Meeting title (optional)"
          className="flex-1 border border-gray-200 rounded-md px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={loading}
          className="bg-accent text-white rounded-full px-5 py-2 text-sm font-semibold disabled:opacity-50 whitespace-nowrap"
        >
          {loading ? "..." : scheduling ? "Schedule" : "🎥 Start now"}
        </button>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <button
          type="button"
          onClick={() => setScheduling((s) => !s)}
          className="text-xs text-accent hover:underline"
        >
          {scheduling ? "Start instantly instead" : "Schedule for later instead"}
        </button>

        {isAdmin && (
          // Admin-only, one-click, and not tucked behind "Schedule for
          // later" -- works for an instant meeting too (the API already
          // resolves inviteScope="everyone" regardless of scheduledAt),
          // since previously this was only reachable after expanding the
          // scheduling section, which an admin wanting to just "Start now
          // and invite everyone" shouldn't have to do.
          <button
            type="button"
            onClick={() => setInviteMode((m) => (m === "everyone" ? "none" : "everyone"))}
            className={`text-xs rounded-full px-3 py-1 border font-medium transition-colors ${
              inviteMode === "everyone"
                ? "bg-accent border-accent text-white"
                : "border-gray-200 text-gray-600 hover:bg-gray-50"
            }`}
          >
            {inviteMode === "everyone" ? "✓ Inviting everyone" : "Invite everyone"}
          </button>
        )}

        {/* Invite one whole Directory group (department/affinity group) in
            one click, same as "Invite everyone" above -- also not gated
            behind "Schedule for later" anymore, and open to any user (not
            just admins), matching who could already do this before. */}
        <button
          type="button"
          onClick={() => setInviteMode((m) => (m === "group" ? "none" : "group"))}
          className={`text-xs rounded-full px-3 py-1 border font-medium transition-colors ${
            inviteMode === "group"
              ? "bg-accent border-accent text-white"
              : "border-gray-200 text-gray-600 hover:bg-gray-50"
          }`}
        >
          {inviteMode === "group" ? "✓ Inviting a group" : "Invite a group"}
        </button>
      </div>

      {inviteMode === "everyone" && (
        <p className="text-xs text-gray-400 border border-gray-100 rounded-lg p-2">
          Every employee will get an invite, a notification, and (if email is configured) an email.
        </p>
      )}

      {inviteMode === "group" && (
        <select
          value={inviteGroupId}
          onChange={(e) => setInviteGroupId(e.target.value)}
          className="w-full border border-gray-200 rounded-md px-2 py-2 text-sm bg-white"
        >
          <option value="">Select a group from the Directory...</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
      )}

      {scheduling && (
        <div className="flex flex-col gap-2.5 border-t border-gray-100 pt-2.5">
          <div className="flex gap-2">
            <input
              type="date"
              required={scheduling}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="flex-1 border border-gray-200 rounded-md px-3 py-2 text-sm"
            />
            <input
              type="time"
              required={scheduling}
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="flex-1 border border-gray-200 rounded-md px-3 py-2 text-sm"
            />
          </div>

          <div className="flex gap-2">
            <select
              value={recurrence}
              onChange={(e) => setRecurrence(e.target.value)}
              className="flex-1 border border-gray-200 rounded-md px-2 py-2 text-sm bg-white"
            >
              {RECURRENCE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            {recurrence && (
              <input
                type="number"
                min={1}
                max={52}
                value={recurrenceCount}
                onChange={(e) => setRecurrenceCount(Number(e.target.value) || 1)}
                title="Number of occurrences"
                className="w-20 border border-gray-200 rounded-md px-2 py-2 text-sm"
              />
            )}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Meeting password (optional)"
              className="flex-1 border border-gray-200 rounded-md px-3 py-2 text-sm"
            />
            <label className="flex items-center gap-1.5 text-xs text-gray-600 whitespace-nowrap px-1">
              <input type="checkbox" checked={waitingRoom} onChange={(e) => setWaitingRoom(e.target.checked)} className="rounded" />
              Waiting room
            </label>
          </div>

          <div>
            <div className="flex gap-3 text-xs mb-1.5">
              <button
                type="button"
                onClick={() => setInviteMode(inviteMode === "specific" ? "none" : "specific")}
                className={inviteMode === "specific" ? "text-accent font-medium" : "text-gray-500"}
              >
                Invite specific people
              </button>
            </div>

            {inviteMode === "specific" && (
              <div className="max-h-32 overflow-y-auto border border-gray-100 rounded-lg p-2 flex flex-col gap-1">
                {users.map((u) => (
                  <label key={u.id} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={inviteUserIds.includes(u.id)} onChange={() => toggleUser(u.id)} className="rounded" />
                    {u.name}
                    {u.title && <span className="text-xs text-gray-400">· {u.title}</span>}
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {error && <p className="text-xs text-red-600">{error}</p>}
    </form>
  );
}
