"use client";

import { useState } from "react";

export type PollData = {
  id: string;
  options: { id: string; text: string; voteCount: number }[];
  myOptionId: string | null;
};

// Live poll results -- clicking an option votes (or moves your existing
// vote) via /api/polls/[id]/vote, then swaps in the fresh counts the API
// returns rather than re-fetching the whole post. Same interaction and
// visual language as IdeaPollCard: one bar per option, revealed (fill +
// percentage · count) once you've voted, plain option list before that.
export default function PollCard({ poll }: { poll: PollData }) {
  const [options, setOptions] = useState(poll.options);
  const [myOptionId, setMyOptionId] = useState(poll.myOptionId);
  const [voting, setVoting] = useState(false);

  const totalVotes = options.reduce((sum, o) => sum + o.voteCount, 0);

  async function vote(optionId: string) {
    if (voting || optionId === myOptionId) return;
    setVoting(true);
    try {
      const res = await fetch(`/api/polls/${poll.id}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ optionId }),
      });
      if (res.ok) {
        const data = await res.json();
        setOptions(data.options);
        setMyOptionId(data.myOptionId);
      }
    } finally {
      setVoting(false);
    }
  }

  return (
    <div className="mb-3 flex flex-col gap-1.5">
      {options.map((o) => {
        const pct = totalVotes ? Math.round((o.voteCount / totalVotes) * 100) : 0;
        const mine = o.id === myOptionId;
        return (
          <button
            key={o.id}
            type="button"
            onClick={() => vote(o.id)}
            disabled={voting}
            className={`relative overflow-hidden text-left border rounded-xl px-3 py-2 text-sm transition-colors disabled:cursor-default ${
              mine ? "border-accent" : "border-gray-200 hover:bg-gray-50"
            }`}
          >
            {myOptionId && (
              <span
                className="absolute inset-y-0 left-0 bg-blue-50"
                style={{ width: `${pct}%` }}
                aria-hidden
              />
            )}
            <span className="relative flex items-center justify-between gap-2">
              <span className={mine ? "font-medium text-accent" : "text-gray-700"}>{o.text}</span>
              {myOptionId && (
                <span className="text-xs text-gray-500 shrink-0">
                  {pct}% · {o.voteCount}
                </span>
              )}
            </span>
          </button>
        );
      })}
      <p className="text-xs text-gray-400">
        {totalVotes} vote{totalVotes === 1 ? "" : "s"}
        {!myOptionId && " · tap an option to vote"}
      </p>
    </div>
  );
}
