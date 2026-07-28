"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Member = {
  userId: string;
  name: string;
  avatarInitials: string | null;
  role: string;
};

type Candidate = { id: string; name: string };

// Admin-only controls: promote/demote a member to "leader" (the only way
// anyone becomes one -- see /api/groups/[id]/members/[userId]), remove a
// member, or add someone directly (bypasses eligibility on purpose).
export default function GroupMembersManager({
  groupId,
  members,
  candidates,
}: {
  groupId: string;
  members: Member[];
  candidates: Candidate[];
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [addUserId, setAddUserId] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function toggleLeader(userId: string, currentRole: string) {
    setBusyId(userId);
    setError(null);
    try {
      const res = await fetch(`/api/groups/${groupId}/members/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: currentRole === "leader" ? "member" : "leader" }),
      });
      if (res.ok) router.refresh();
      else setError("Couldn't update that member.");
    } finally {
      setBusyId(null);
    }
  }

  async function removeMember(userId: string) {
    if (!confirm("Remove this member from the group?")) return;
    setBusyId(userId);
    setError(null);
    try {
      const res = await fetch(`/api/groups/${groupId}/members/${userId}`, { method: "DELETE" });
      if (res.ok) router.refresh();
      else setError("Couldn't remove that member.");
    } finally {
      setBusyId(null);
    }
  }

  async function addMember() {
    if (!addUserId) return;
    setBusyId(addUserId);
    setError(null);
    try {
      const res = await fetch(`/api/groups/${groupId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: addUserId }),
      });
      if (res.ok) {
        setAddUserId("");
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Couldn't add that person.");
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="bg-gray-50 rounded-md p-4 mt-3">
      <p className="text-xs text-gray-500 mb-2">Manage members (admin)</p>

      <div className="flex flex-col gap-2 mb-3">
        {members.map((m) => (
          <div key={m.userId} className="flex items-center justify-between gap-2 bg-white rounded-lg px-2 py-1.5">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-6 h-6 rounded-full bg-blue-50 flex items-center justify-center text-[10px] text-accent shrink-0">
                {m.avatarInitials ?? "?"}
              </div>
              <span className="text-xs truncate">{m.name}</span>
              {m.role === "leader" && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 shrink-0">Leader</span>
              )}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={() => toggleLeader(m.userId, m.role)}
                disabled={busyId === m.userId}
                className="text-[11px] text-accent hover:underline disabled:opacity-50"
              >
                {m.role === "leader" ? "Demote" : "Make leader"}
              </button>
              <button
                onClick={() => removeMember(m.userId)}
                disabled={busyId === m.userId}
                className="text-[11px] text-red-500 hover:underline disabled:opacity-50"
              >
                Remove
              </button>
            </div>
          </div>
        ))}
        {members.length === 0 && <p className="text-xs text-gray-400">No members yet.</p>}
      </div>

      {candidates.length > 0 && (
        <div className="flex gap-2">
          <select
            value={addUserId}
            onChange={(e) => setAddUserId(e.target.value)}
            className="flex-1 min-w-0 border border-gray-200 rounded-md px-2 py-1.5 text-xs bg-white"
          >
            <option value="">Add a person...</option>
            {candidates.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button
            onClick={addMember}
            disabled={!addUserId || busyId === addUserId}
            className="text-xs bg-white border border-gray-200 rounded-md px-3 py-1.5 hover:bg-gray-100 disabled:opacity-50 shrink-0"
          >
            Add
          </button>
        </div>
      )}

      {error && <p className="text-xs text-red-600 mt-2">{error}</p>}
    </div>
  );
}
