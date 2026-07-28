"use client";

import { useState } from "react";

export type IdeaVoteCounts = { support: number; neutral: number; against: number };

const OPTIONS: { key: keyof IdeaVoteCounts; label: string }[] = [
  { key: "support", label: "Support" },
  { key: "neutral", label: "Neutral" },
  { key: "against", label: "Against" },
];

// Poll-style participation on an idea -- same interaction and visual
// language as PollCard (percentage bars, one vote per person, click a
// different option to move your vote) rather than a plain upvote count.
export default function IdeaPollCard({
  ideaId,
  counts,
  myStance,
}: {
  ideaId: string;
  counts: IdeaVoteCounts;
  myStance: string | null;
}) {
  const [voteCounts, setVoteCounts] = useState(counts);
  const [stance, setStance] = useState(myStance);
  const [voting, setVoting] = useState(false);

  const total = voteCounts.support + voteCounts.neutral + voteCounts.against;

  async function vote(next: keyof IdeaVoteCounts) {
    if (voting || next === stance) return;
    setVoting(true);
    try {
      const res = await fetch(`/api/ideas/${ideaId}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stance: next }),
      });
      if (res.ok) {
        const data = await res.json();
        setVoteCounts(data.counts);
        setStance(data.myStance);
      }
    } finally {
      setVoting(false);
    }
  }

  return (
    <div className="flex flex-col gap-1.5 mb-1">
      {OPTIONS.map((o) => {
        const count = voteCounts[o.key];
        const pct = total ? Math.round((count / total) * 100) : 0;
        const mine = o.key === stance;
        return (
          <button
            key={o.key}
            type="button"
            onClick={() => vote(o.key)}
            disabled={voting}
            className={`relative overflow-hidden text-left border rounded-xl px-3 py-2 text-sm transition-colors disabled:cursor-default ${
              mine ? "border-accent" : "border-gray-200 hover:bg-gray-50"
            }`}
          >
            {stance && (
              <span
                className="absolute inset-y-0 left-0 bg-blue-50"
                style={{ width: `${pct}%` }}
                aria-hidden
              />
            )}
            <span className="relative flex items-center justify-between gap-2">
              <span className={mine ? "font-medium text-accent" : "text-gray-700"}>{o.label}</span>
              {stance && (
                <span className="text-xs text-gray-500 shrink-0">
                  {pct}% · {count}
                </span>
              )}
            </span>
          </button>
        );
      })}
      <p className="text-xs text-gray-400">
        {total} vote{total === 1 ? "" : "s"}
        {!stance && " · tap an option to vote"}
      </p>
    </div>
  );
}
