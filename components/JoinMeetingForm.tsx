"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// Accepts a bare room code ("kgn-482-917"), a full invite link
// ("http://.../meetings/kgn-482-917"), or -- since invite links get sent
// as plain text in messages and aren't clickable -- a whole copy-pasted
// message that happens to contain a link somewhere in it, e.g.
// `Join my meeting "Team Sync": http://host/meetings/kgn-482-917`.
// Whatever the shape, this pulls out just the room code.
function extractRoomCode(input: string) {
  const trimmed = input.trim();
  if (!trimmed) return "";

  // If there's a URL anywhere in the pasted text, use that instead of
  // trying to parse the whole string as one -- `new URL()` throws on
  // anything that isn't itself a bare, complete URL.
  const urlMatch = trimmed.match(/https?:\/\/\S+/);
  const candidate = urlMatch ? urlMatch[0] : trimmed;

  try {
    const url = new URL(candidate);
    const parts = url.pathname.split("/").filter(Boolean);
    return parts[parts.length - 1] ?? "";
  } catch {
    // Not a URL at all -- treat the original input as a bare room code.
    return trimmed;
  }
}

export default function JoinMeetingForm() {
  const router = useRouter();
  const [value, setValue] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const code = extractRoomCode(value);
    if (!code) return;
    router.push(`/meetings/${code}`);
  }

  return (
    <form onSubmit={handleSubmit} className="flex gap-2 bg-white border border-gray-200 rounded-2xl p-3">
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Paste an invite link or room code (e.g. kgn-482-917)"
        className="flex-1 border border-gray-200 rounded-md px-3 py-2 text-sm"
      />
      <button
        type="submit"
        disabled={!value.trim()}
        className="border border-gray-200 rounded-full px-5 py-2 text-sm font-semibold hover:bg-gray-50 transition-colors disabled:opacity-50 whitespace-nowrap"
      >
        🔗 Join a meeting
      </button>
    </form>
  );
}
