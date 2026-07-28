"use client";

import { useEffect, useState } from "react";
import { useSocket } from "./SocketProvider";

type PollOption = { id: string; text: string; votes: number };
type Poll = {
  id: string;
  question: string;
  closedAt: string | null;
  totalVotes: number;
  myOptionId: string | null;
  options: PollOption[];
};

// Results show instantly to everyone still in the call -- new polls and
// vote counts are pushed over the meeting's Socket.io room rather than
// polled, same pattern as the chat panel.
export default function MeetingPollPanel({
  meetingId,
  canModerate,
}: {
  meetingId: string;
  canModerate: boolean;
}) {
  const socket = useSocket();
  const [polls, setPolls] = useState<Poll[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);

  useEffect(() => {
    fetch(`/api/meetings/${meetingId}/polls`)
      .then((r) => (r.ok ? r.json() : []))
      .then(setPolls)
      .catch(() => {});
  }, [meetingId]);

  useEffect(() => {
    if (!socket) return;
    const onNew = (p: Poll) => setPolls((prev) => [p, ...prev]);
    const onUpdate = (u: { id: string; totalVotes: number; options: PollOption[] }) =>
      setPolls((prev) =>
        prev.map((p) => (p.id === u.id ? { ...p, totalVotes: u.totalVotes, options: u.options } : p))
      );
    const onClosed = ({ id }: { id: string }) =>
      setPolls((prev) => prev.map((p) => (p.id === id ? { ...p, closedAt: new Date().toISOString() } : p)));
    socket.on("meeting:poll:new", onNew);
    socket.on("meeting:poll:update", onUpdate);
    socket.on("meeting:poll:closed", onClosed);
    return () => {
      socket.off("meeting:poll:new", onNew);
      socket.off("meeting:poll:update", onUpdate);
      socket.off("meeting:poll:closed", onClosed);
    };
  }, [socket]);

  async function vote(pollId: string, optionId: string) {
    setPolls((prev) =>
      prev.map((p) => (p.id === pollId ? { ...p, myOptionId: optionId } : p))
    );
    await fetch(`/api/meetings/${meetingId}/polls/${pollId}/vote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ optionId }),
    }).catch(() => {});
  }

  async function closePoll(pollId: string) {
    await fetch(`/api/meetings/${meetingId}/polls/${pollId}/close`, { method: "POST" }).catch(() => {});
  }

  async function createPoll(e: React.FormEvent) {
    e.preventDefault();
    const cleanOptions = options.map((o) => o.trim()).filter(Boolean);
    if (!question.trim() || cleanOptions.length < 2) return;
    const res = await fetch(`/api/meetings/${meetingId}/polls`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: question.trim(), options: cleanOptions }),
    });
    if (res.ok) {
      setQuestion("");
      setOptions(["", ""]);
      setShowCreate(false);
    }
  }

  return (
    <div className="bg-white border border-gray-200 rounded-xl mb-3 p-3 text-sm max-h-80 overflow-y-auto">
      {canModerate && (
        <div className="mb-3">
          {!showCreate ? (
            <button
              onClick={() => setShowCreate(true)}
              className="text-xs text-accent font-semibold border border-accent/30 rounded-full px-3 py-1.5 hover:bg-accent/5"
            >
              + New poll
            </button>
          ) : (
            <form onSubmit={createPoll} className="flex flex-col gap-2 border border-gray-200 rounded-lg p-3">
              <input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask a question..."
                className="border border-gray-200 rounded-md px-2 py-1.5 text-sm"
                autoFocus
              />
              {options.map((opt, i) => (
                <input
                  key={i}
                  value={opt}
                  onChange={(e) =>
                    setOptions((prev) => prev.map((o, idx) => (idx === i ? e.target.value : o)))
                  }
                  placeholder={`Option ${i + 1}`}
                  className="border border-gray-200 rounded-md px-2 py-1.5 text-sm"
                />
              ))}
              <div className="flex items-center gap-2">
                {options.length < 8 && (
                  <button
                    type="button"
                    onClick={() => setOptions((prev) => [...prev, ""])}
                    className="text-xs text-gray-500 hover:underline"
                  >
                    + Add option
                  </button>
                )}
                <div className="flex-1" />
                <button type="button" onClick={() => setShowCreate(false)} className="text-xs text-gray-400">
                  Cancel
                </button>
                <button type="submit" className="text-xs text-white bg-accent rounded-full px-3 py-1.5 font-semibold">
                  Launch poll
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {polls.length === 0 && <p className="text-xs text-gray-400">No polls yet.</p>}

      <div className="flex flex-col gap-3">
        {polls.map((p) => (
          <div key={p.id} className="border border-gray-100 rounded-lg p-3">
            <div className="flex items-center justify-between mb-2">
              <p className="font-semibold">{p.question}</p>
              {p.closedAt && <span className="text-[11px] text-gray-400">Closed</span>}
            </div>
            <div className="flex flex-col gap-1.5">
              {p.options.map((o) => {
                const pct = p.totalVotes > 0 ? Math.round((o.votes / p.totalVotes) * 100) : 0;
                const mine = p.myOptionId === o.id;
                return (
                  <button
                    key={o.id}
                    onClick={() => !p.closedAt && vote(p.id, o.id)}
                    disabled={!!p.closedAt}
                    className={`relative text-left border rounded-md px-2 py-1.5 overflow-hidden ${
                      mine ? "border-accent" : "border-gray-200"
                    } disabled:cursor-default`}
                  >
                    <div
                      className="absolute inset-y-0 left-0 bg-accent/10"
                      style={{ width: `${pct}%` }}
                    />
                    <span className="relative flex items-center justify-between">
                      <span>
                        {o.text} {mine && "✓"}
                      </span>
                      <span className="text-gray-500">
                        {o.votes} · {pct}%
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-gray-400 mt-1.5">{p.totalVotes} votes</p>
            {canModerate && !p.closedAt && (
              <button onClick={() => closePoll(p.id)} className="text-[11px] text-red-500 hover:underline mt-1">
                Close poll
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
