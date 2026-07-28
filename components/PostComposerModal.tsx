"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import CreatePostForm from "./CreatePostForm";

// A floating version of the same composer used at the top of the Feed --
// this is what lets the sidebar's "Post" button work from anywhere in the
// app (Directory, Messages, Settings, ...), not just when you're already
// looking at the Feed. Posting always goes to the main feed (no groupId),
// then closes and navigates you there so you can see it land.
export default function PostComposerModal({
  open,
  onClose,
  isAdmin,
}: {
  open: boolean;
  onClose: () => void;
  isAdmin: boolean;
}) {
  const router = useRouter();

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-start justify-center pt-16 px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white rounded-2xl shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 pt-4">
          <h2 className="text-sm font-semibold">New post</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="text-gray-400 hover:text-gray-700 text-lg leading-none w-7 h-7 flex items-center justify-center rounded-full hover:bg-gray-100"
          >
            ×
          </button>
        </div>
        <div className="p-4 pt-2">
          <CreatePostForm
            isAdmin={isAdmin}
            onPosted={() => {
              onClose();
              router.push("/feed");
            }}
          />
        </div>
      </div>
    </div>
  );
}
