"use client";

import { useState } from "react";

export default function SaveButton({
  postId,
  initialSaved,
}: {
  postId: string;
  initialSaved: boolean;
}) {
  const [saved, setSaved] = useState(initialSaved);
  const [pending, setPending] = useState(false);

  async function toggle() {
    if (pending) return;
    setPending(true);
    setSaved((s) => !s);
    try {
      const res = await fetch(`/api/posts/${postId}/save`, { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        setSaved(data.saved);
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      onClick={toggle}
      title={saved ? "Remove from saved" : "Save post"}
      aria-pressed={saved}
      className={`flex items-center px-3 py-1.5 rounded-full transition-colors hover:bg-amber-50 ${
        saved ? "text-amber-600" : "text-gray-500 hover:text-amber-600"
      }`}
    >
      <span className="text-base">{saved ? "🔖" : "📑"}</span>
    </button>
  );
}
