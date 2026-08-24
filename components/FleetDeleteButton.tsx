"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// Admin-only delete action shared by vehicle/driver/manager/fuel-log
// detail pages -- same confirm-then-DELETE pattern as DeleteGroupButton.
export default function FleetDeleteButton({
  apiPath,
  redirectTo,
  confirmMessage,
  label = "Delete",
}: {
  apiPath: string;
  redirectTo: string;
  confirmMessage: string;
  label?: string;
}) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    if (!confirm(confirmMessage)) return;
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch(apiPath, { method: "DELETE" });
      if (res.ok) {
        router.push(redirectTo);
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Couldn't delete that.");
        setDeleting(false);
      }
    } catch {
      setError("Couldn't delete that.");
      setDeleting(false);
    }
  }

  return (
    <div>
      <button
        onClick={handleDelete}
        disabled={deleting}
        className="text-xs text-red-600 border border-red-200 rounded-md px-3 py-1.5 hover:bg-red-50 disabled:opacity-50"
      >
        {deleting ? "Deleting..." : label}
      </button>
      {error && <p className="text-xs text-red-600 mt-1.5">{error}</p>}
    </div>
  );
}
