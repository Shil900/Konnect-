import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notifyUser } from "@/lib/notify";

// Vote (or change your vote) on a poll. One vote per person per poll --
// enforced here by removing any existing vote across all of this poll's
// options before recording the new one, since PollVote's own unique
// constraint is scoped per-option (which would otherwise let someone
// vote for two options at once).
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;

  const body = await req.json();
  const optionId = body.optionId as string;

  const option = await prisma.pollOption.findUnique({ where: { id: optionId } });
  if (!option || option.pollId !== params.id) {
    return NextResponse.json({ error: "That option doesn't belong to this poll" }, { status: 400 });
  }

  await prisma.pollVote.deleteMany({
    where: { userId, option: { pollId: params.id } },
  });
  await prisma.pollVote.create({ data: { optionId, userId } });

  const poll = await prisma.poll.findUnique({ where: { id: params.id }, include: { post: true } });
  if (poll && poll.post.authorId !== userId) {
    const voter = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
    await notifyUser({
      recipientId: poll.post.authorId,
      actorId: userId,
      type: "poll",
      message: `${voter?.name ?? "Someone"} voted on your poll`,
      link: `/profile/${poll.post.authorId}`,
    });
  }

  const options = await prisma.pollOption.findMany({
    where: { pollId: params.id },
    include: { votes: true },
  });

  return NextResponse.json({
    options: options.map((o) => ({ id: o.id, text: o.text, voteCount: o.votes.length })),
    myOptionId: optionId,
  });
}
