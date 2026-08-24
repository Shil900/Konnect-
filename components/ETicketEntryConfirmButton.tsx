"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// Transport office's per-line sign-off (paper form step 4). Toggling
// off is there for "confirmed this by mistake" corrections.
export default function ETicketEntryConfirmButton({
  eTicketId,
  entryId,
  confirmed,
}: {
  eTicketId: string;
  entryId: string;
  confirmed: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function toggle() {
    setBusy(true);
    try {
      const res = await fetch(`/api/fleet/eticket/${eTicketId}/entries/${entryId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmed: !confirmed }),
      });
      if (res.ok) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      onClick={toggle}
      disabled={busy}
      className={`text-xs px-2.5 py-1 rounded-full font-medium shrink-0 disabled:opacity-50 ${
        confirmed ? "bg-emerald-50 text-emerald-600 hover:bg-emerald-100" : "bg-amber-50 text-amber-600 hover:bg-amber-100"
      }`}
    >
      {confirmed ? "✓ Confirmed" : "Confirm"}
    </button>
  );
}
