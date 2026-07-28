"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const OPTIONS: { status: string; label: string }[] = [
  { status: "accepted", label: "Accept" },
  { status: "maybe", label: "Maybe" },
  { status: "declined", label: "Decline" },
];

export default function MeetingRsvpButtons({
  meetingId,
  currentStatus,
}: {
  meetingId: string;
  currentStatus: string | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(currentStatus);

  async function respond(next: string) {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/meetings/${meetingId}/rsvp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      if (res.ok) {
        setStatus(next);
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-1">
      {OPTIONS.map((o) => (
        <button
          key={o.status}
          onClick={() => respond(o.status)}
          disabled={busy}
          className={
            "text-xs px-2.5 py-1 rounded-full border transition-colors disabled:opacity-50 " +
            (status === o.status
              ? "bg-accent text-white border-accent"
              : "border-gray-200 text-gray-600 hover:bg-gray-50")
          }
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
