"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const DISMISS_KEY = "kengen-dismissed-emergency-id";

// Sitewide banner for the most recent emergency alert post. Dismissal is
// remembered per-device via localStorage keyed by the post's id -- so
// dismissing one alert doesn't hide a newer one that comes in after it.
export default function EmergencyBanner({
  alert,
}: {
  alert: { id: string; content: string } | null;
}) {
  const [dismissedId, setDismissedId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setDismissedId(localStorage.getItem(DISMISS_KEY));
    setHydrated(true);
  }, []);

  if (!alert || !hydrated || dismissedId === alert.id) return null;

  function dismiss() {
    if (!alert) return;
    localStorage.setItem(DISMISS_KEY, alert.id);
    setDismissedId(alert.id);
  }

  return (
    <div className="bg-red-600 text-white rounded-xl px-4 py-2.5 mb-3 flex items-center gap-3">
      <span className="text-lg shrink-0">🚨</span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold uppercase tracking-wide opacity-90">Emergency alert</p>
        <p className="text-sm truncate">{alert.content}</p>
      </div>
      <Link
        href={`/feed#${alert.id}`}
        className="text-xs font-semibold bg-white/15 hover:bg-white/25 rounded-full px-3 py-1 shrink-0 transition-colors"
      >
        View
      </Link>
      <button
        onClick={dismiss}
        aria-label="Dismiss"
        className="text-white/80 hover:text-white text-sm shrink-0"
      >
        ×
      </button>
    </div>
  );
}
