import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import fs from "fs/promises";
import path from "path";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Real "Storage Usage" -- this app's uploads are plain files under
// public/uploads (see /api/upload), so actual bytes used is genuinely
// computable by fs.stat-ing every file this user's own rows reference,
// rather than needing a separate byte-tracking column kept in sync.
async function sizeOf(url: string | null | undefined): Promise<number> {
  if (!url || !url.startsWith("/uploads/")) return 0;
  try {
    const stat = await fs.stat(path.join(process.cwd(), "public", url));
    return stat.size;
  } catch {
    return 0; // file was moved/deleted on disk -- don't fail the whole report over one missing file
  }
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const userId = (session.user as any).id as string;

  const [posts, documents, stories, avatarUser] = await Promise.all([
    prisma.post.findMany({ where: { authorId: userId }, select: { mediaUrl: true } }),
    prisma.document.findMany({ where: { uploadedById: userId }, select: { fileUrl: true } }),
    prisma.story.findMany({ where: { authorId: userId }, select: { imageUrl: true } }),
    prisma.user.findUnique({ where: { id: userId }, select: { avatarUrl: true } }),
  ]);

  const [postBytes, docBytes, storyBytes, avatarBytes] = await Promise.all([
    Promise.all(posts.map((p) => sizeOf(p.mediaUrl))).then((sizes) => sizes.reduce((a, b) => a + b, 0)),
    Promise.all(documents.map((d) => sizeOf(d.fileUrl))).then((sizes) => sizes.reduce((a, b) => a + b, 0)),
    Promise.all(stories.map((s) => sizeOf(s.imageUrl))).then((sizes) => sizes.reduce((a, b) => a + b, 0)),
    sizeOf(avatarUser?.avatarUrl),
  ]);

  const totalBytes = postBytes + docBytes + storyBytes + avatarBytes;

  return NextResponse.json({
    totalBytes,
    breakdown: {
      posts: postBytes,
      documents: docBytes,
      stories: storyBytes,
      avatar: avatarBytes,
    },
    fileCounts: {
      posts: posts.filter((p) => p.mediaUrl).length,
      documents: documents.length,
      stories: stories.length,
    },
  });
}
