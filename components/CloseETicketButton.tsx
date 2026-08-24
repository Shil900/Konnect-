"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// Paper form step 5: "e-ticket closed at the end of the month." Blocked
// server-side while any journey line is unconfirmed -- the error from
// that check is shown here rather than guessed at client-side.
export default function CloseETicketButton({ eTicketId, serialNo }: { eTicketId: string; serialNo: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClose() {
    if (!confirm(`Close ${serialNo}? No more journeys can be logged against it after this.`)) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/fleet/eticket/${eTicketId}/close`, { method: "POST" });
      if (res.ok) {
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Couldn't close this ticket.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        onClick={handleClose}
        disabled={busy}
        className="text-xs text-white bg-gray-800 rounded-md px-3 py-1.5 hover:bg-gray-900 disabled:opacity-50"
      >
        {busy ? "Closing..." : "Close ticket"}
      </button>
      {error && <p className="text-xs text-red-600 mt-1.5 max-w-xs">{error}</p>}
    </div>
  );
}
