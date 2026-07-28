"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function StartMeetingForm() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(false);

  async function start(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    try {
      const res = await fetch("/api/meetings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.trim() }),
      });
      if (res.ok) {
        const meeting = await res.json();
        router.push(`/meetings/${meeting.roomCode}`);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={start} className="flex gap-2 bg-white border border-gray-200 rounded-2xl p-3">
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
        {loading ? "Starting..." : "🎥 Start a meeting"}
      </button>
    </form>
  );
}
