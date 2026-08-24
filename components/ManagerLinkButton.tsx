"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// Lets the signed-in user claim ("This is me") or release the link
// between their account and this Management profile -- see
// /api/fleet/managers/[id]/link. Linking is what grants
// requireFleetManager() actions (open/close E-Tickets, confirm journey
// entries) to whoever holds this profile.
export default function ManagerLinkButton({
  managerId,
  linkedToMe,
  linkedToSomeoneElse,
  canUnlink,
}: {
  managerId: string;
  linkedToMe: boolean;
  linkedToSomeoneElse: boolean;
  canUnlink: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function call(method: "POST" | "DELETE") {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/fleet/managers/${managerId}/link`, { method });
      if (res.ok) {
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Couldn't update the link.");
      }
    } finally {
      setBusy(false);
    }
  }

  if (linkedToMe) {
    return (
      <div className="flex items-center gap-2">
        <span className="text-xs px-2 py-0.5 rounded-full bg-[#3B2E8C]/10 text-[#3B2E8C] font-medium">Linked to your account</span>
        <button onClick={() => call("DELETE")} disabled={busy} className="text-xs text-gray-400 hover:text-red-600 disabled:opacity-50">
          Unlink
        </button>
        {error && <p className="text-xs text-red-600">{error}</p>}
      </div>
    );
  }

  if (linkedToSomeoneElse) {
    return canUnlink ? (
      <div className="flex items-center gap-2">
        <span className="text-xs text-gray-400">Linked to another account</span>
        <button onClick={() => call("DELETE")} disabled={busy} className="text-xs text-red-600 hover:underline disabled:opacity-50">
          Unlink
        </button>
        {error && <p className="text-xs text-red-600">{error}</p>}
      </div>
    ) : null;
  }

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={() => call("POST")}
        disabled={busy}
        className="text-xs text-[#3B2E8C] border border-[#3B2E8C]/30 rounded-md px-3 py-1.5 hover:bg-[#3B2E8C]/5 disabled:opacity-50"
      >
        {busy ? "Linking..." : "This is me -- link my account"}
      </button>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
