import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { postVisibilityWhere } from "@/lib/postVisibility";
import { notifyUsers } from "@/lib/notify";
import { extractMentionedUserIds } from "@/lib/mentions";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;
  const me = await prisma.user.findUnique({ where: { id: userId }, select: { isAdmin: true } });
  const visibility = await postVisibilityWhere(userId, me?.isAdmin ?? false);

  const posts = await prisma.post.findMany({
    where: visibility,
    orderBy: { createdAt: "desc" },
    include: { author: true, likes: true, comments: true },
    take: 50,
  });
  return NextResponse.json(posts);
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;

  const body = await req.json();
  const content = (body.content ?? "").trim();
  if (!content) {
    return NextResponse.json({ error: "Content is required" }, { status: 400 });
  }

  // Allowlisted rather than accepted as an arbitrary string -- an
  // unrecognized kind would still be persisted and later rendered/
  // branched-on by the client with no defined behavior.
  const VALID_KINDS = ["update", "announcement", "kudos", "poll", "event", "circular", "emergency"];
  const kind = VALID_KINDS.includes(body.kind) ? body.kind : "update";
  const mediaType = body.mediaType || null;
  const mediaUrl = body.mediaUrl || null;

  if (typeof content === "string" && content.length > 5000) {
    return NextResponse.json({ error: "Post content is too long (max 5000 characters)." }, { status: 400 });
  }

  // Circulars and emergency alerts are both official, admin-only post
  // kinds -- circulars additionally require a PDF; emergencies don't
  // (an alert needs to go out fast, a document can follow separately).
  if (kind === "circular" || kind === "emergency") {
    const author = await prisma.user.findUnique({ where: { id: userId } });
    if (!author?.isAdmin) {
      return NextResponse.json(
        { error: `Only admins can publish ${kind === "circular" ? "circulars" : "emergency alerts"}.` },
        { status: 403 }
      );
    }
    if (kind === "circular" && (mediaType !== "pdf" || !mediaUrl)) {
      return NextResponse.json(
        { error: "Circulars must include a PDF attachment." },
        { status: 400 }
      );
    }
  }

  // Polls need at least 2 non-empty options.
  let pollOptions: string[] = [];
  if (kind === "poll") {
    pollOptions = Array.isArray(body.pollOptions)
      ? body.pollOptions.map((o: unknown) => String(o ?? "").trim()).filter(Boolean)
      : [];
    if (pollOptions.length < 2) {
      return NextResponse.json({ error: "A poll needs at least 2 options." }, { status: 400 });
    }
  }

  let post;
  try {
    post = await prisma.post.create({
      data: {
        content,
        kind,
        mediaUrl,
        mediaType,
        mediaName: body.mediaName || null,
        authorId: userId,
        groupId: body.groupId ?? null,
        ...(kind === "poll"
          ? { poll: { create: { options: { create: pollOptions.map((text) => ({ text })) } } } }
          : {}),
      },
      include: {
        author: true,
        likes: true,
        comments: true,
        poll: { include: { options: { include: { votes: true } } } },
      },
    });
  } catch (err: any) {
    // Surface the real reason instead of a generic 500 -- e.g. the SQLite
    // table being out of sync with schema.prisma after an edit that
    // hasn't been picked up with `prisma db push` yet.
    console.error("Failed to create post:", err);
    return NextResponse.json(
      { error: `Couldn't create the post: ${err?.message ?? "unknown database error"}` },
      { status: 500 }
    );
  }

  // Emergency alerts go out to literally everyone -- not just whoever
  // happens to be following the author -- since the whole point is that
  // no one misses it.
  if (kind === "emergency") {
    const everyone = await prisma.user.findMany({ where: { id: { not: userId } }, select: { id: true } });
    await notifyUsers(
      everyone.map((u) => u.id),
      {
        actorId: userId,
        type: "emergency",
        message: `EMERGENCY ALERT: ${content.slice(0, 120)}`,
        link: `/profile/${userId}`,
      }
    );
  }

  // "@FirstLast" mentions in the post body -- see lib/mentions.ts for how
  // a handle is inferred from name since there's no separate username
  // field. Skipped for emergency broadcasts, which already notify
  // everyone.
  if (kind !== "emergency") {
    const mentionedIds = await extractMentionedUserIds(content, userId);
    if (mentionedIds.length > 0) {
      await notifyUsers(mentionedIds, {
        actorId: userId,
        type: "mention",
        message: `${post.author.name} mentioned you in a post`,
        link: `/profile/${userId}`,
      });
    }
  }

  return NextResponse.json(post, { status: 201 });
}
