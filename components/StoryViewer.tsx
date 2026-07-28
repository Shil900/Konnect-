"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type StoryItem = {
  id: string;
  imageUrl: string;
  caption: string | null;
  createdAt: string;
};

function timeAgo(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 60) return `${mins}m`;
  return `${Math.round(mins / 60)}h`;
}

export default function StoryViewer({
  authorName,
  authorInitials,
  stories,
}: {
  authorName: string;
  authorInitials: string;
  stories: StoryItem[];
}) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const current = stories[index];

  function next() {
    if (index < stories.length - 1) setIndex(index + 1);
    else router.push("/feed");
  }

  function prev() {
    if (index > 0) setIndex(index - 1);
  }

  return (
    <div className="w-full max-w-sm mx-auto">
      <div className="flex gap-1 mb-3">
        {stories.map((s, i) => (
          <div key={s.id} className="flex-1 h-1 rounded-full bg-gray-200 overflow-hidden">
            <div
              className={`h-full bg-accent transition-all ${i <= index ? "w-full" : "w-0"}`}
            />
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2 mb-3">
        <div className="w-9 h-9 rounded-full bg-blue-50 flex items-center justify-center text-xs font-semibold text-accent">
          {authorInitials}
        </div>
        <div>
          <p className="text-sm font-semibold leading-tight">{authorName}</p>
          <p className="text-xs text-gray-400 leading-tight">{timeAgo(current.createdAt)} ago</p>
        </div>
        <button
          onClick={() => router.push("/feed")}
          className="ml-auto text-gray-400 hover:text-gray-600 text-xl leading-none px-2"
          aria-label="Close"
        >
          ×
        </button>
      </div>

      <div className="relative rounded-2xl overflow-hidden bg-black">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={current.imageUrl}
          alt={current.caption ?? ""}
          className="w-full max-h-[70vh] object-contain bg-black"
        />
        <button
          onClick={prev}
          aria-label="Previous story"
          className="absolute left-0 top-0 h-full w-1/3"
        />
        <button
          onClick={next}
          aria-label="Next story"
          className="absolute right-0 top-0 h-full w-2/3"
        />
        {current.caption && (
          <p className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent text-white text-sm px-4 py-3">
            {current.caption}
          </p>
        )}
      </div>

      <div className="flex justify-between mt-3 text-sm">
        <button
          onClick={prev}
          disabled={index === 0}
          className="text-gray-500 disabled:opacity-30"
        >
          ← Back
        </button>
        <span className="text-xs text-gray-400">
          {index + 1} / {stories.length}
        </span>
        <button onClick={next} className="text-accent font-medium">
          {index < stories.length - 1 ? "Next →" : "Done"}
        </button>
      </div>
    </div>
  );
}
