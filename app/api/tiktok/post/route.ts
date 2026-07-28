import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/requireAdmin";
import { initVideoPost } from "@/lib/tiktok";

// Admin-only, same reasoning as circular posts/emergency alerts -- sending
// something to the company's public TikTok account is an official-comms
// action, not something any employee should be able to trigger.
export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const body = await req.json().catch(() => ({}));
  const videoPath = (body.videoUrl ?? "").toString();
  const title = (body.title ?? "").toString().trim().slice(0, 150);

  // Only accept a path we actually served via /api/upload -- same
  // same-origin pin used for documents/articles, doubly important here
  // since this URL gets handed to TikTok's servers to fetch (PULL_FROM_URL).
  if (!videoPath.startsWith("/uploads/")) {
    return NextResponse.json({ error: "Invalid video reference." }, { status: 400 });
  }
  if (!title) {
    return NextResponse.json({ error: "A title is required." }, { status: 400 });
  }

  const base = process.env.NEXTAUTH_URL;
  if (!base || base.includes("localhost")) {
    // TikTok's servers need to fetch this URL themselves -- a localhost
    // dev server isn't reachable from TikTok's side, so this would fail
    // silently/confusingly otherwise. Real (deployed, public) URL only.
    return NextResponse.json(
      { error: "Posting to TikTok needs a publicly reachable NEXTAUTH_URL (not localhost) -- this only works once the app is deployed." },
      { status: 400 }
    );
  }

  try {
    const result = await initVideoPost(`${base}${videoPath}`, title);
    return NextResponse.json(result);
  } catch (err: any) {
    console.error("TikTok post failed:", err);
    return NextResponse.json(
      { error: err?.message ?? "Couldn't post to TikTok." },
      { status: 502 }
    );
  }
}
