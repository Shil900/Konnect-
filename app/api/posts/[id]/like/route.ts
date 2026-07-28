import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notifyUser } from "@/lib/notify";

// Toggle a like on a post for the signed-in user.
export async function POST(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const userId = (session.user as any).id as string;
  const postId = params.id;

  const existing = await prisma.like.findUnique({
    where: { postId_userId: { postId, userId } },
  });

  if (existing) {
    await prisma.like.delete({ where: { id: existing.id } });
  } else {
    await prisma.like.create({ data: { postId, userId } });

    // Notify the post's author -- but not when you like your own post.
    const post = await prisma.post.findUnique({
      where: { id: postId },
      select: { authorId: true },
    });
    if (post) {
      const liker = await prisma.user.findUnique({
        where: { id: userId },
        select: { name: true },
      });
      await notifyUser({
        recipientId: post.authorId,
        actorId: userId,
        type: "like",
        message: `${liker?.name ?? "Someone"} liked your post`,
        link: `/profile/${post.authorId}`,
      });
    }
  }

  const count = await prisma.like.count({ where: { postId } });

  return NextResponse.json({ liked: !existing, count });
}
