"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function GroupJoinButton({
  groupId,
  isMember,
  eligible,
  reason,
}: {
  groupId: string;
  isMember: boolean;
  eligible: boolean;
  reason: string | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/groups/${groupId}/${isMember ? "leave" : "join"}`, {
        method: "POST",
      });
      if (res.ok) {
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Something went wrong.");
      }
    } finally {
      setBusy(false);
    }
  }

  if (!isMember && !eligible) {
    return (
      <div>
        <button
          disabled
          className="bg-gray-100 text-gray-400 rounded-full px-4 py-1.5 text-sm font-medium cursor-not-allowed"
        >
          Join group
        </button>
        {reason && <p className="text-xs text-gray-500 mt-1">{reason}</p>}
      </div>
    );
  }

  return (
    <div>
      <button
        onClick={handleClick}
        disabled={busy}
        className={
          isMember
            ? "border border-gray-200 text-gray-600 rounded-full px-4 py-1.5 text-sm font-medium hover:bg-gray-50 disabled:opacity-50"
            : "bg-gradient-to-br from-[#3B2E8C] to-[#F2941D] text-white rounded-full px-4 py-1.5 text-sm font-semibold disabled:opacity-50"
        }
      >
        {busy ? "..." : isMember ? "Leave group" : "Join group"}
      </button>
      {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
    </div>
  );
}
