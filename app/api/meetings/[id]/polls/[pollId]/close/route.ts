import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireMeetingHostOrCohost } from "@/lib/meetingHelpers";
import { getIO } from "@/lib/socketServer";

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string; pollId: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const userId = (session.user as any).id as string;

  const auth = await requireMeetingHostOrCohost(params.id, userId, "close-poll");
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: 403 });

  const poll = await prisma.meetingPoll.findUnique({ where: { id: params.pollId } });
  if (!poll || poll.meetingId !== params.id) {
    return NextResponse.json({ error: "Poll not found" }, { status: 404 });
  }

  await prisma.meetingPoll.update({ where: { id: params.pollId }, data: { closedAt: new Date() } });

  getIO()?.to(`meeting:${params.id}`).emit("meeting:poll:closed", { id: params.pollId });

  return NextResponse.json({ ok: true });
}
