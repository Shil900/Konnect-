import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Delete your own post. Nothing here cascades automatically (no
// onDelete: Cascade in schema.prisma), so a plain post.delete() would
// fail on the first foreign key it hits -- a comment, a like, a save, or
// (for a poll post) a vote. Clean those up first, in one transaction, so
// the post either fully disappears or nothing changes at all.
export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;

  const post = await prisma.post.findUnique({ where: { id: params.id } });
  if (!post) {
    return NextResponse.json({ error: "Post not found" }, { status: 404 });
  }
  if (post.authorId !== userId) {
    return NextResponse.json({ error: "You can only delete your own posts." }, { status: 403 });
  }

  try {
    const poll = await prisma.poll.findUnique({ where: { postId: post.id } });
    await prisma.$transaction([
      ...(poll
        ? [
            prisma.pollVote.deleteMany({ where: { option: { pollId: poll.id } } }),
            prisma.pollOption.deleteMany({ where: { pollId: poll.id } }),
            prisma.poll.delete({ where: { id: poll.id } }),
          ]
        : []),
      prisma.comment.deleteMany({ where: { postId: post.id } }),
      prisma.like.deleteMany({ where: { postId: post.id } }),
      prisma.savedPost.deleteMany({ where: { postId: post.id } }),
      prisma.post.delete({ where: { id: post.id } }),
    ]);
  } catch (err: any) {
    console.error("Failed to delete post:", err);
    return NextResponse.json(
      { error: `Couldn't delete the post: ${err?.message ?? "unknown database error"}` },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
