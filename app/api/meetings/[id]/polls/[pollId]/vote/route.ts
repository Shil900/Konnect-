import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireMeetingParticipant } from "@/lib/meetingHelpers";
import { getIO } from "@/lib/socketServer";

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string; pollId: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const userId = (session.user as any).id as string;

  const auth = await requireMeetingParticipant(params.id, userId);
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: 403 });

  const poll = await prisma.meetingPoll.findUnique({
    where: { id: params.pollId },
    include: { options: true },
  });
  if (!poll || poll.meetingId !== params.id) {
    return NextResponse.json({ error: "Poll not found" }, { status: 404 });
  }
  if (poll.closedAt) {
    return NextResponse.json({ error: "This poll is closed." }, { status: 400 });
  }

  const body = await req.json().catch(() => ({}));
  const optionId = String(body.optionId ?? "");
  const option = poll.options.find((o) => o.id === optionId);
  if (!option) {
    return NextResponse.json({ error: "Unknown option" }, { status: 400 });
  }

  // One vote per poll, not per option -- clear any previous choice within
  // this poll before recording the new one, so switching your vote works.
  await prisma.meetingPollVote.deleteMany({
    where: { userId, option: { pollId: params.pollId } },
  });
  await prisma.meetingPollVote.create({ data: { optionId, userId } });

  const updated = await prisma.meetingPoll.findUnique({
    where: { id: params.pollId },
    include: { options: { include: { votes: true } } },
  });
  const totalVotes = updated!.options.reduce((sum, o) => sum + o.votes.length, 0);
  const payload = {
    id: updated!.id,
    totalVotes,
    options: updated!.options.map((o) => ({ id: o.id, text: o.text, votes: o.votes.length })),
  };

  getIO()?.to(`meeting:${params.id}`).emit("meeting:poll:update", payload);

  return NextResponse.json({ ok: true, myOptionId: optionId, ...payload });
}
