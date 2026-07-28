"use client";

import { useState } from "react";

export default function IdeaVoteButton({
  ideaId,
  initialCount,
  initialVoted,
}: {
  ideaId: string;
  initialCount: number;
  initialVoted: boolean;
}) {
  const [count, setCount] = useState(initialCount);
  const [voted, setVoted] = useState(initialVoted);
  const [pending, setPending] = useState(false);

  async function toggle() {
    if (pending) return;
    setPending(true);
    const wasVoted = voted;
    setVoted(!wasVoted);
    setCount((c) => (wasVoted ? c - 1 : c + 1));
    try {
      const res = await fetch(`/api/ideas/${ideaId}/vote`, { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        setCount(data.voteCount);
        setVoted(data.votedByMe);
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      onClick={toggle}
      className={`flex flex-col items-center justify-center gap-0.5 w-12 h-14 rounded-xl border transition-colors shrink-0 ${
        voted ? "border-accent bg-blue-50 text-accent" : "border-gray-200 text-gray-500 hover:bg-gray-50"
      }`}
    >
      <span className="text-sm leading-none">▲</span>
      <span className="text-xs font-semibold">{count}</span>
    </button>
  );
}
