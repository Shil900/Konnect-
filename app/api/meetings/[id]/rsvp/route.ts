import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notifyUser } from "@/lib/notify";

const VALID_STATUSES = ["accepted", "declined", "maybe"];

// Accept / Decline / Maybe on a scheduled meeting invite. Upserts rather
// than requiring a pre-existing MeetingInvite row, so someone who wasn't
// explicitly invited (e.g. found the meeting via a department broadcast
// they're not literally a GroupMember of) can still RSVP if they have the
// link -- same "the link itself is the real access control" spirit as
// joining a call.
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;

  const body = await req.json().catch(() => ({}));
  const status = String(body.status ?? "");
  if (!VALID_STATUSES.includes(status)) {
    return NextResponse.json({ error: "status must be accepted, declined, or maybe" }, { status: 400 });
  }

  const meeting = await prisma.meeting.findUnique({ where: { id: params.id } });
  if (!meeting) {
    return NextResponse.json({ error: "Meeting not found" }, { status: 404 });
  }

  const invite = await prisma.meetingInvite.upsert({
    where: { meetingId_userId: { meetingId: params.id, userId } },
    update: { status },
    create: { meetingId: params.id, userId, status },
  });

  if (meeting.hostId !== userId) {
    const responder = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
    await notifyUser({
      recipientId: meeting.hostId,
      actorId: userId,
      type: "meeting",
      message: `${responder?.name ?? "Someone"} ${status} your meeting invite`,
      link: `/meetings/${meeting.roomCode}`,
    });
  }

  return NextResponse.json(invite);
}
