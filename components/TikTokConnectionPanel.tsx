"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

const ERROR_MESSAGES: Record<string, string> = {
  state_mismatch: "That connection attempt timed out or was tampered with -- try connecting again.",
  connect_failed: "TikTok didn't accept that connection. Double-check the app's redirect URI and credentials in TIKTOK_SETUP.md.",
  access_denied: "The TikTok login/consent screen was cancelled.",
};

export default function TikTokConnectionPanel({
  configured,
  connected,
  username,
  connectedByName,
  connectedAt,
}: {
  configured: boolean;
  connected: boolean;
  username: string | null;
  connectedByName: string | null;
  connectedAt: string | null;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [disconnecting, setDisconnecting] = useState(false);
  const urlError = searchParams.get("error");
  const justConnected = searchParams.get("connected") === "1";

  async function disconnect() {
    if (!confirm("Disconnect the KenGen TikTok account? Explore will stop showing its videos until it's reconnected.")) return;
    setDisconnecting(true);
    try {
      const res = await fetch("/api/tiktok", { method: "DELETE" });
      if (res.ok) router.refresh();
    } finally {
      setDisconnecting(false);
    }
  }

  return (
    <div className="bg-white border border-gray-200 rounded-2xl p-5">
      {justConnected && (
        <p className="text-xs text-green-700 bg-green-50 rounded-md px-3 py-2 mb-4">
          Connected successfully.
        </p>
      )}
      {urlError && (
        <p className="text-xs text-red-600 bg-red-50 rounded-md px-3 py-2 mb-4">
          {ERROR_MESSAGES[urlError] ?? "Something went wrong connecting to TikTok."}
        </p>
      )}

      {connected ? (
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <p className="text-sm font-medium">
              Connected as {username ? `@${username}` : "the KenGen TikTok account"}
            </p>
            <p className="text-xs text-gray-400 mt-0.5">
              {connectedByName && `Connected by ${connectedByName}`}
              {connectedAt && ` · ${new Date(connectedAt).toLocaleDateString()}`}
            </p>
          </div>
          <div className="flex gap-2">
            <a
              href="/api/tiktok/oauth/start"
              className="text-xs border border-gray-200 rounded-full px-3 py-1.5 hover:bg-gray-50"
            >
              Reconnect
            </a>
            <button
              onClick={disconnect}
              disabled={disconnecting}
              className="text-xs text-red-600 border border-red-200 rounded-full px-3 py-1.5 hover:bg-red-50 disabled:opacity-50"
            >
              {disconnecting ? "Disconnecting..." : "Disconnect"}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <p className="text-sm text-gray-500">Not connected yet.</p>
          <a
            href={configured ? "/api/tiktok/oauth/start" : undefined}
            aria-disabled={!configured}
            className={`text-sm rounded-full px-4 py-2 font-medium ${
              configured ? "bg-accent text-white hover:opacity-90" : "bg-gray-100 text-gray-400 cursor-not-allowed pointer-events-none"
            }`}
          >
            Connect @kengenkenya
          </a>
        </div>
      )}
    </div>
  );
}
