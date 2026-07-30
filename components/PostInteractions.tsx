"use client";

import { useState } from "react";
import CommentSection from "./CommentSection";
import ShareButton from "./ShareButton";
import SaveButton from "./SaveButton";
import { DocumentIcon } from "./icons";
import PollCard, { type PollData } from "./PollCard";

type Comment = {
  id: string;
  content: string;
  author: { name: string };
};

// Owns the like/comment/share/save state for a post, and the post's
// attached media (photo, video, or PDF). Bundling the media in here
// (rather than PostCard) is what lets a double-tap on a photo and a click
// on the heart button stay in sync -- they're updating the same React
// state instead of two disconnected ones.
export default function PostInteractions({
  postId,
  mediaUrl,
  mediaType,
  mediaName,
  initialLiked,
  initialCount,
  initialSaved,
  comments,
  poll,
}: {
  postId: string;
  mediaUrl?: string | null;
  mediaType?: string | null;
  mediaName?: string | null;
  initialLiked: boolean;
  initialCount: number;
  initialSaved: boolean;
  comments: Comment[];
  poll?: PollData | null;
}) {
  const [liked, setLiked] = useState(initialLiked);
  const [count, setCount] = useState(initialCount);
  const [pending, setPending] = useState(false);
  const [showHeart, setShowHeart] = useState(false);

  async function toggleLike() {
    if (pending) return;
    setPending(true);
    const wasLiked = liked;
    setLiked(!wasLiked);
    setCount((c) => (wasLiked ? c - 1 : c + 1));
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

  function handleDoubleClick() {
    if (mediaType !== "image") return;
    setShowHeart(true);
    window.setTimeout(() => setShowHeart(false), 650);
    // Instagram's double-tap always likes -- it never unlikes.
    if (!liked) toggleLike();
  }

  return (
    <div>
      {mediaUrl && mediaType === "image" && (
        <div
          className="relative mb-3 select-none cursor-pointer"
          onDoubleClick={handleDoubleClick}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={mediaUrl}
            alt=""
            draggable={false}
            className="w-full max-h-96 object-cover rounded-2xl border border-gray-100"
          />
          {showHeart && (
            <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <span className="text-7xl text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)] animate-ping">
                ♥
              </span>
            </span>
          )}
        </div>
      )}

      {mediaUrl && mediaType === "video" && (
        <div className="mb-3">
          <video
            src={mediaUrl}
            controls
            className="w-full max-h-96 rounded-2xl border border-gray-100 bg-black"
          />
        </div>
      )}

      {mediaUrl && mediaType === "youtube" && (
        <div className="mb-3 aspect-video w-full rounded-2xl overflow-hidden border border-gray-100 bg-black">
          <iframe
            src={mediaUrl}
            title="Video"
            className="w-full h-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      )}

      {mediaUrl && mediaType === "pdf" && (
        <a
          href={mediaUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mb-3 flex items-center gap-3 border border-gray-200 rounded-2xl px-4 py-3 hover:bg-gray-50 transition-colors"
        >
          <span className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
            <DocumentIcon size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium truncate">{mediaName ?? "Document.pdf"}</p>
            <p className="text-xs text-gray-400">PDF document · tap to open</p>
          </div>
        </a>
      )}

      {poll && <PollCard poll={poll} />}

      <div className="flex items-center justify-between text-sm border-t border-gray-100 pt-1 -mx-1">
        <button
          onClick={toggleLike}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full transition-colors hover:bg-red-50 ${
            liked ? "text-red-600" : "text-gray-500 hover:text-red-600"
          }`}
          aria-pressed={liked}
        >
          <span>{liked ? "♥" : "♡"}</span>
          {count}
        </button>
        <CommentSection postId={postId} initialComments={comments} initialCount={comments.length} />
        <ShareButton postId={postId} />
        <SaveButton postId={postId} initialSaved={initialSaved} />
      </div>
    </div>
  );
}
