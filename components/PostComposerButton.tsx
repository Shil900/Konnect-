"use client";

import { useState } from "react";
import PostComposerModal from "./PostComposerModal";

// The sidebar's "Post" button (and the mobile tab bar's center button --
// see `variant`). Used to just be a link to /feed, which did nothing
// useful if you were already there -- now it pops open a compose box
// from anywhere in the app, same idea as Twitter/X's compose button.
export default function PostComposerButton({
  isAdmin,
  variant = "sidebar",
}: {
  isAdmin: boolean;
  variant?: "sidebar" | "mobileTab";
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      {variant === "sidebar" ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-4 mx-3 bg-gradient-to-br from-[#3B2E8C] to-[#F2941D] text-white rounded-full py-3 text-center text-[15px] font-semibold shadow-sm hover:opacity-90 transition-opacity"
        >
          Post
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="New post"
          className="flex items-center justify-center w-8 h-8 rounded-full bg-gradient-to-br from-[#3B2E8C] to-[#F2941D] text-white shadow-sm"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </button>
      )}
      <PostComposerModal open={open} onClose={() => setOpen(false)} isAdmin={isAdmin} />
    </>
  );
}
