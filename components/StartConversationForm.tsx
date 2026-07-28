"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Person = { id: string; name: string; title: string | null };

export default function StartConversationForm({ users }: { users: Person[] }) {
  const router = useRouter();
  const [mode, setMode] = useState<"dm" | "group">("dm");

  // Direct message
  const [userId, setUserId] = useState("");

  // Group / team channel
  const [channelName, setChannelName] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleSelected(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function startDm(e: React.FormEvent) {
    e.preventDefault();
    if (!userId || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      if (res.ok) {
        const data = await res.json();
        router.push(`/messages/${data.id}`);
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Couldn't start that conversation.");
      }
    } finally {
      setLoading(false);
    }
  }

  async function createChannel(e: React.FormEvent) {
    e.preventDefault();
    if (!channelName.trim() || selectedIds.size < 2 || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: channelName.trim(), userIds: Array.from(selectedIds) }),
      });
      if (res.ok) {
        const data = await res.json();
        router.push(`/messages/${data.id}`);
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Couldn't create that channel.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mb-4">
      <div className="flex gap-1 mb-2">
        <button
          type="button"
          onClick={() => setMode("dm")}
          className={`text-xs font-medium px-3 py-1.5 rounded-full transition-colors ${
            mode === "dm" ? "bg-accent text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
          }`}
        >
          Direct message
        </button>
        <button
          type="button"
          onClick={() => setMode("group")}
          className={`text-xs font-medium px-3 py-1.5 rounded-full transition-colors ${
            mode === "group" ? "bg-accent text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
          }`}
        >
          Team channel
        </button>
      </div>

      {mode === "dm" ? (
        <form onSubmit={startDm} className="flex gap-2">
          <select
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            className="flex-1 border border-gray-200 rounded-md px-3 py-2 text-sm"
          >
            <option value="">New message to...</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
                {u.title ? ` -- ${u.title}` : ""}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={!userId || loading}
            className="bg-accent text-white rounded-md px-4 py-2 text-sm font-medium disabled:opacity-50"
          >
            Start
          </button>
        </form>
      ) : (
        <form onSubmit={createChannel} className="bg-white border border-gray-200 rounded-xl p-3">
          <input
            value={channelName}
            onChange={(e) => setChannelName(e.target.value)}
            placeholder="Channel name, e.g. Olkaria Shift Team"
            className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm mb-2"
          />
          <p className="text-xs text-gray-400 mb-1.5">
            Add people ({selectedIds.size} selected -- need at least 2)
          </p>
          <div className="max-h-36 overflow-y-auto flex flex-wrap gap-1.5 mb-2">
            {users.map((u) => {
              const selected = selectedIds.has(u.id);
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => toggleSelected(u.id)}
                  className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${
                    selected
                      ? "bg-accent text-white border-accent"
                      : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100"
                  }`}
                >
                  {u.name}
                </button>
              );
            })}
          </div>
          <button
            type="submit"
            disabled={!channelName.trim() || selectedIds.size < 2 || loading}
            className="bg-accent text-white rounded-md px-4 py-2 text-sm font-medium disabled:opacity-50"
          >
            Create channel
          </button>
        </form>
      )}

      {error && <p className="text-xs text-red-600 mt-1.5">{error}</p>}
    </div>
  );
}
