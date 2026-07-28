"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// Admin-only. Deleting a group ungroups its posts/events/documents
// (see the API route) rather than deleting them, but membership and the
// group itself are gone for good -- hence the confirm() with the group's
// name in it, same pattern as GroupMembersManager's removeMember.
export default function DeleteGroupButton({ groupId, groupName }: { groupId: string; groupName: string }) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    if (!confirm(`Delete "${groupName}"? Its posts, events, and documents will stay but won't be grouped anymore. This can't be undone.`)) {
      return;
    }
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch(`/api/groups/${groupId}`, { method: "DELETE" });
      if (res.ok) {
        router.push("/directory");
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Couldn't delete this group.");
        setDeleting(false);
      }
    } catch {
      setError("Couldn't delete this group.");
      setDeleting(false);
    }
  }

  return (
    <div className="mt-3">
      <button
        onClick={handleDelete}
        disabled={deleting}
        className="w-full text-xs text-red-600 border border-red-200 rounded-md px-3 py-1.5 hover:bg-red-50 disabled:opacity-50"
      >
        {deleting ? "Deleting..." : "Delete group"}
      </button>
      {error && <p className="text-xs text-red-600 mt-1.5">{error}</p>}
    </div>
  );
}
