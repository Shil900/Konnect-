"use client";

import { useState } from "react";

type Comment = {
  id: string;
  content: string;
  author: { name: string };
};

export default function CommentSection({
  postId,
  initialComments,
  initialCount,
}: {
  postId: string;
  initialComments: Comment[];
  initialCount: number;
}) {
  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState(initialComments);
  const [count, setCount] = useState(initialCount);
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/posts/${postId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: text }),
      });
      if (res.ok) {
        const comment = await res.json();
        setComments((c) => [...c, comment]);
        setCount((c) => c + 1);
        setText("");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-gray-500 hover:bg-blue-50 hover:text-accent transition-colors"
      >
        <span>💬</span> {count}
      </button>

      {open && (
        <div className="mt-3 flex flex-col gap-2">
          {comments.map((c) => (
            <div key={c.id} className="bg-gray-50 rounded-2xl px-3 py-2 text-sm">
              <span className="font-medium">{c.author.name}</span>{" "}
              <span className="text-gray-700">{c.content}</span>
            </div>
          ))}
          <form onSubmit={submit} className="flex gap-2">
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Write a comment..."
              className="flex-1 border border-gray-200 rounded-full px-4 py-1.5 text-sm"
            />
            <button
              type="submit"
              disabled={submitting || !text.trim()}
              className="text-sm text-accent font-medium disabled:opacity-50"
            >
              Send
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
