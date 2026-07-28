"use client";

import { useState } from "react";

export default function LikeButton({
  postId,
  initialLiked,
  initialCount,
}: {
  postId: string;
  initialLiked: boolean;
  initialCount: number;
}) {
  const [liked, setLiked] = useState(initialLiked);
  const [count, setCount] = useState(initialCount);
  const [pending, setPending] = useState(false);

  async function toggle() {
    if (pending) return;
    setPending(true);
    // optimistic update
    setLiked((l) => !l);
    setCount((c) => (liked ? c - 1 : c + 1));
    try {
      const res = await fetch(`/api/posts/${postId}/like`, { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        setLiked(data.liked);
        setCount(data.count);
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      onClick={toggle}
      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full transition-colors hover:bg-red-50 ${
        liked ? "text-red-600" : "text-gray-500 hover:text-red-600"
      }`}
      aria-pressed={liked}
    >
      <span>{liked ? "♥" : "♡"}</span>
      {count}
    </button>
  );
}
