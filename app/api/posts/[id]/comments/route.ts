import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notifyUser, notifyUsers } from "@/lib/notify";
import { extractMentionedUserIds } from "@/lib/mentions";
import { postVisibilityWhere } from "@/lib/postVisibility";

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;

  // Was previously unauthenticated and didn't check whether the caller
  // can actually see the parent post -- comments on a private group's
  // posts leaked to anyone who knew (or guessed) the post id. Same
  // private-group check the feed/explore/profile queries already use.
  const me = await prisma.user.findUnique({ where: { id: userId }, select: { isAdmin: true } });
  const visibility = await postVisibilityWhere(userId, me?.isAdmin ?? false);
  const post = await prisma.post.findFirst({ where: { id: params.id, AND: [visibility] } });
  if (!post) {
    return NextResponse.json({ error: "Post not found" }, { status: 404 });
  }

  const comments = await prisma.comment.findMany({
    where: { postId: params.id },
    orderBy: { createdAt: "asc" },
    include: { author: true },
  });
  return NextResponse.json(comments);
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const body = await req.json();
  const content = (body.content ?? "").trim();
  if (!content) {
    return NextResponse.json({ error: "Comment can't be empty" }, { status: 400 });
  }

  const userId = (session.user as any).id as string;

  const comment = await prisma.comment.create({
    data: {
      content,
      postId: params.id,
      authorId: userId,
    },
    include: { author: true },
  });

  // Notify the post's author -- but not when you comment on your own post.
  const post = await prisma.post.findUnique({
    where: { id: params.id },
    select: { authorId: true },
  });
  if (post) {
    await notifyUser({
      recipientId: post.authorId,
      actorId: userId,
      type: "comment",
      message: `${comment.author.name} commented on your post`,
      link: `/profile/${post.authorId}`,
    });
  }

  // "@FirstLast" mentions in the comment -- notified separately from the
  // post-author comment notice above (a mentioned person may not be the
  // post's author at all).
  const mentionedIds = await extractMentionedUserIds(content, userId);
  if (mentionedIds.length > 0) {
    await notifyUsers(mentionedIds, {
      actorId: userId,
      type: "mention",
      message: `${comment.author.name} mentioned you in a comment`,
      link: `/profile/${post?.authorId ?? userId}`,
    });
  }

  return NextResponse.json(comment, { status: 201 });
}
