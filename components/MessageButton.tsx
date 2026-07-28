"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function MessageButton({ userId }: { userId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function startConversation() {
    if (loading) return;
    setLoading(true);
    try {
      const res = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      if (res.ok) {
        const data = await res.json();
        router.push(`/messages/${data.id}`);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      onClick={startConversation}
      disabled={loading}
      className="border border-gray-200 rounded-full px-4 py-1.5 text-sm font-medium hover:bg-gray-50 transition-colors disabled:opacity-50"
    >
      Message
    </button>
  );
}
