import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireMeetingParticipant, requireMeetingHostOrCohost } from "@/lib/meetingHelpers";
import { getIO } from "@/lib/socketServer";

function serialize(poll: any, userId: string) {
  const totalVotes = poll.options.reduce((sum: number, o: any) => sum + o.votes.length, 0);
  return {
    id: poll.id,
    question: poll.question,
    closedAt: poll.closedAt,
    createdAt: poll.createdAt,
    totalVotes,
    myOptionId: poll.options.find((o: any) => o.votes.some((v: any) => v.userId === userId))?.id ?? null,
    options: poll.options.map((o: any) => ({
      id: o.id,
      text: o.text,
      votes: o.votes.length,
    })),
  };
}

// Any admitted participant can see and vote on polls; only the host/co-host
// can create or close one -- mirrors the same "results shown instantly"
// idea as the org-wide feed Poll model, but scoped to a single live call.
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const userId = (session.user as any).id as string;

  const auth = await requireMeetingParticipant(params.id, userId);
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: 403 });

  const polls = await prisma.meetingPoll.findMany({
    where: { meetingId: params.id },
    include: { options: { include: { votes: true } } },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(polls.map((p) => serialize(p, userId)));
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const userId = (session.user as any).id as string;

  const auth = await requireMeetingHostOrCohost(params.id, userId, "create-poll");
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const question = String(body.question ?? "").trim();
  const options: string[] = Array.isArray(body.options)
    ? body.options.map((o: unknown) => String(o).trim()).filter(Boolean)
    : [];

  if (!question || options.length < 2) {
    return NextResponse.json({ error: "A poll needs a question and at least 2 options." }, { status: 400 });
  }

  const poll = await prisma.meetingPoll.create({
    data: {
      meetingId: params.id,
      question,
      options: { create: options.map((text) => ({ text })) },
    },
    include: { options: { include: { votes: true } } },
  });

  const payload = serialize(poll, userId);
  getIO()?.to(`meeting:${params.id}`).emit("meeting:poll:new", payload);

  return NextResponse.json(payload, { status: 201 });
}
