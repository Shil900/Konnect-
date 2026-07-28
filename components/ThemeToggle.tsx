"use client";

import { useEffect, useState } from "react";

type Mode = "light" | "dark" | "system";

// A Light/Dark/System segmented switch. The `dark` class it toggles on
// <html> is what everything else in the app responds to (see
// globals.css). The initial class is actually set by an inline script in
// layout.tsx before hydration, so this component just reads that state
// back on mount rather than deciding the theme itself -- that avoids a
// flash of the wrong theme.
//
// `initialMode` comes from the DB (User.themePreference, read server-side
// by whoever renders this) so the choice is cross-device, not just
// per-browser localStorage -- this component still writes localStorage
// too (that's what the pre-hydration script reads), and best-effort PATCHes
// /api/settings so the DB stays in sync.
export default function ThemeToggle({
  className = "",
  initialMode,
}: {
  className?: string;
  initialMode?: Mode;
}) {
  const [mode, setMode] = useState<Mode>(initialMode ?? "system");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (!initialMode) {
      const stored = (localStorage.getItem("theme") as Mode | null) ?? "system";
      setMode(stored);
    }
  }, [initialMode]);

  function apply(next: Mode) {
    setMode(next);
    const dark = next === "dark" || (next === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", dark);
    try {
      localStorage.setItem("theme", next);
    } catch {
      // localStorage can throw in locked-down browser contexts -- the
      // toggle still works for the rest of the session either way.
    }
    fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ themePreference: next }),
    }).catch(() => {
      // Cross-device sync is a nice-to-have -- this device's own toggle
      // above already applied regardless of whether the save succeeds.
    });
  }

  const options: { key: Mode; label: string; Icon: () => JSX.Element }[] = [
    { key: "light", label: "Light", Icon: SunIcon },
    { key: "dark", label: "Dark", Icon: MoonIcon },
    { key: "system", label: "System", Icon: SystemIcon },
  ];

  return (
    <div className={`flex items-center gap-1 bg-gray-100 rounded-full p-1 text-xs font-medium ${className}`}>
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          onClick={() => apply(o.key)}
          aria-pressed={mounted && mode === o.key}
          className={`flex-1 flex items-center justify-center gap-1.5 rounded-full py-1.5 transition-colors ${
            mounted && mode === o.key ? "bg-white text-gray-900 shadow-sm" : "text-gray-500"
          }`}
        >
          <o.Icon /> {o.label}
        </button>
      ))}
    </div>
  );
}

function SunIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M2 12h2M20 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M21 12.5A8.5 8.5 0 1 1 11.5 3 6.5 6.5 0 0 0 21 12.5Z" />
    </svg>
  );
}

function SystemIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="4" width="18" height="12" rx="1.5" />
      <path d="M8 20h8M12 16v4" />
    </svg>
  );
}
