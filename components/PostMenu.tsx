"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { MoreIcon, TrashIcon } from "./icons";

// Reads the current session client-side and compares against the post's
// authorId itself -- keeps the "can I delete this" check self-contained
// instead of threading a currentUserId prop through every page that lists
// posts (Feed, Group, Saved, Profile). Renders nothing at all for anyone
// who isn't the author, so there's no empty "..." button on other people's
// posts.
export default function PostMenu({ postId, authorId }: { postId: string; authorId?: string }) {
  const { data: session } = useSession();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const myId = session?.user ? ((session.user as any).id as string) : null;
  const isOwner = !!myId && myId === authorId;

  useEffect(() => {
    if (!open) return;
    function onClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [open]);

  if (!isOwner) return null;

  async function handleDelete() {
    if (deleting) return;
    if (!window.confirm("Delete this post? This can't be undone.")) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/posts/${postId}`, { method: "DELETE" });
      if (res.ok) {
        setOpen(false);
        router.refresh();
      } else {
        const body = await res.json().catch(() => ({}));
        alert(body.error ?? "Couldn't delete that post.");
      }
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="relative ml-auto shrink-0" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Post options"
        aria-expanded={open}
        className="p-1.5 rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors"
      >
        <MoreIcon size={18} />
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-1 bg-white border border-gray-200 rounded-xl shadow-lg py-1 min-w-[150px] z-10">
          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting}
            className="w-full flex items-center gap-2 text-left px-3 py-2 text-sm text-red-600 hover:bg-red-50 disabled:opacity-50 transition-colors"
          >
            <TrashIcon size={16} />
            {deleting ? "Deleting..." : "Delete post"}
          </button>
        </div>
      )}
    </div>
  );
}
