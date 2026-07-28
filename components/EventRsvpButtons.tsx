"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const OPTIONS: { status: string; label: string; icon: string }[] = [
  { status: "like", label: "Like", icon: "👍" },
  { status: "unlike", label: "Unlike", icon: "👎" },
];

export default function EventRsvpButtons({
  eventId,
  myStatus,
}: {
  eventId: string;
  myStatus: string | null;
}) {
  const router = useRouter();
  const [status, setStatus] = useState(myStatus);
  const [pending, setPending] = useState(false);

  async function rsvp(next: string) {
    if (pending) return;
    setPending(true);
    const prev = status;
    setStatus(next);
    try {
      const res = await fetch(`/api/events/${eventId}/rsvp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      if (!res.ok) {
        setStatus(prev);
      } else {
        router.refresh();
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex gap-1.5">
      {OPTIONS.map((o) => (
        <button
          key={o.status}
          type="button"
          onClick={() => rsvp(o.status)}
          disabled={pending}
          className={`flex items-center gap-1 text-xs px-2.5 py-1 rounded-full font-medium transition-colors disabled:opacity-50 ${
            status === o.status
              ? "bg-accent text-white"
              : "bg-gray-50 text-gray-600 hover:bg-gray-100 border border-gray-200"
          }`}
        >
          <span>{o.icon}</span>
          {o.label}
        </button>
      ))}
    </div>
  );
}
