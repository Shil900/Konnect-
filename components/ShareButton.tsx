"use client";

import { useState } from "react";

export default function ShareButton({ postId }: { postId: string }) {
  const [copied, setCopied] = useState(false);

  async function handleShare() {
    const url = `${window.location.origin}/feed#${postId}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard access can fail in some contexts -- fail silently
    }
  }

  return (
    <button
      onClick={handleShare}
      className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-gray-500 hover:bg-green-50 hover:text-green-700 transition-colors"
    >
      <span>↗</span>
      {copied ? "Link copied" : "Share"}
    </button>
  );
}
