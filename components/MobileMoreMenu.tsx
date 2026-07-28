"use client";

import { useState } from "react";
import Link from "next/link";
import type { ComponentType } from "react";
import { ExploreIcon, SavedIcon, FolderIcon } from "./icons";

// React function/component values can't cross the server->client prop
// boundary (Nav.tsx, which builds the "More" list, is a server
// component), so this client component keeps its own icon lookup by href
// instead of receiving icon components as props -- only plain
// strings/serializable data flow in from Nav.
const ICONS: Record<string, ComponentType<{ size?: number; className?: string }>> = {
  "/explore": ExploreIcon,
  "/saved": SavedIcon,
  "/documents": FolderIcon,
};

type NavItem = { href: string; label: string };

// The main 9-item nav (Home/Messages/Meetings/Directory/Events/Learning/
// News & Articles/Innovation Ideas/Profile) doesn't have room for
// everything -- Explore, Saved, and Documents live behind this "More"
// sheet instead, on both mobile and desktop.
export default function MobileMoreMenu({ items }: { items: NavItem[] }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="More"
        className="flex flex-col items-center justify-center gap-0.5 text-gray-500 w-14 py-1"
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">
          <circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none" />
          <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
          <circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none" />
        </svg>
        <span className="text-[10px]">More</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end md:items-center md:justify-center" onClick={() => setOpen(false)}>
          <div
            className="w-full md:w-80 bg-white rounded-t-2xl md:rounded-2xl p-4 pb-6 md:pb-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-semibold">More</h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="text-gray-400 hover:text-gray-700 text-lg leading-none w-7 h-7 flex items-center justify-center rounded-full hover:bg-gray-100"
              >
                ×
              </button>
            </div>
            <div className="flex flex-col gap-1">
              {items.map((item) => {
                const Icon = ICONS[item.href];
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-4 px-2 py-2.5 rounded-xl text-[15px] text-gray-700 hover:bg-gray-100 transition-colors"
                  >
                    {Icon && <Icon className="shrink-0" />}
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
