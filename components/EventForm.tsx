"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// Official events (townhalls, trainings, company-wide calendar entries)
// are admin-only -- enforced server-side in /api/events, mirrored here so
// non-admins never see a toggle they'd just get rejected on. Celebrations
// (a birthday lunch, a farewell, a team milestone) stay open to everyone.
export default function EventForm({ isAdmin }: { isAdmin: boolean }) {
  const router = useRouter();
  const [kind, setKind] = useState<"event" | "celebration">(isAdmin ? "event" : "celebration");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [startAt, setStartAt] = useState("");
  const [endAt, setEndAt] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !startAt || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          title: title.trim(),
          description: description.trim() || undefined,
          location: location.trim() || undefined,
          startAt,
          endAt: endAt || undefined,
        }),
      });
      if (res.ok) {
        router.push("/events");
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Couldn't create that.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-lg bg-white border border-gray-200 rounded-2xl p-6">
      <h1 className="text-lg font-semibold mb-1">
        {kind === "event" ? "Schedule an event" : "Post a celebration"}
      </h1>
      <p className="text-sm text-gray-500 mb-5">
        {kind === "event"
          ? "Townhalls, trainings, company-wide calendar entries -- anything official."
          : "A birthday lunch, a farewell, a team milestone -- anything worth celebrating together."}
      </p>

      {isAdmin && (
        <div className="flex gap-1 bg-gray-50 rounded-full p-1 mb-5 w-fit">
          <button
            type="button"
            onClick={() => setKind("event")}
            className={`text-xs font-semibold px-3 py-1.5 rounded-full transition-colors ${
              kind === "event" ? "bg-white shadow-sm text-[#3B2E8C]" : "text-gray-500"
            }`}
          >
            Event
          </button>
          <button
            type="button"
            onClick={() => setKind("celebration")}
            className={`text-xs font-semibold px-3 py-1.5 rounded-full transition-colors ${
              kind === "celebration" ? "bg-white shadow-sm text-[#F2941D]" : "text-gray-500"
            }`}
          >
            Celebration
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <label className="text-sm text-gray-600 block mb-1">Title</label>
          <input
            type="text"
            required
            placeholder={kind === "event" ? "e.g. Q3 Safety Townhall" : "e.g. Grace's farewell lunch"}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-sm text-gray-600 block mb-1">Starts</label>
            <input
              type="datetime-local"
              required
              value={startAt}
              onChange={(e) => setStartAt(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-sm text-gray-600 block mb-1">Ends (optional)</label>
            <input
              type="datetime-local"
              value={endAt}
              onChange={(e) => setEndAt(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="text-sm text-gray-600 block mb-1">Location (optional)</label>
          <input
            type="text"
            placeholder="e.g. Olkaria Auditorium or a video call link"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="text-sm text-gray-600 block mb-1">Description (optional)</label>
          <textarea
            rows={4}
            placeholder={kind === "event" ? "What's this event about?" : "What are we celebrating?"}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm resize-y"
          />
        </div>

        {error && <p className="text-xs text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={submitting || !title.trim() || !startAt}
          className="bg-gradient-to-br from-[#3B2E8C] to-[#F2941D] text-white rounded-full py-2.5 text-sm font-semibold disabled:opacity-50 self-start px-6"
        >
          {submitting ? "Creating..." : kind === "event" ? "Create event" : "Post celebration"}
        </button>
      </form>
    </div>
  );
}
