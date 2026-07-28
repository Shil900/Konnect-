import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  uniqueRoomCode,
  sendMeetingControlSignal,
  logMeetingAction,
  requireMeetingHostOrCohost,
} from "@/lib/meetingHelpers";

// Breakout rooms are just child Meetings (Meeting.parentMeetingId) -- each
// its own mesh call with its own MeetingParticipant rows, round-robin
// assigned from whoever's currently admitted to the parent call. Host-only,
// since splitting people into rooms is a moderation action, same spirit as
// the other host-action endpoints.
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const userId = (session.user as any).id as string;

  const meeting = await prisma.meeting.findUnique({ where: { id: params.id } });
  if (!meeting) return NextResponse.json({ error: "Meeting not found" }, { status: 404 });
  if (meeting.hostId !== userId) return NextResponse.json([]);

  const rooms = await prisma.meeting.findMany({
    where: { parentMeetingId: params.id, endedAt: null },
    include: { participants: { where: { leftAt: null } } },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json(
    rooms.map((r) => ({
      id: r.id,
      roomCode: r.roomCode,
      title: r.title,
      participantCount: r.participants.length,
    }))
  );
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const userId = (session.user as any).id as string;

  // Consolidated onto the shared host/co-host helper for consistency with
  // the other host-action routes -- "create-breakout-rooms" isn't in
  // COHOST_ALLOWED_ACTIONS, so this stays host-only exactly as before.
  const check = await requireMeetingHostOrCohost(params.id, userId, "create-breakout-rooms");
  if ("error" in check) {
    return NextResponse.json({ error: check.error }, { status: check.error === "Meeting not found" ? 404 : 403 });
  }
  const meeting = check.meeting;

  const body = await req.json().catch(() => ({}));
  const count = Math.min(Math.max(Number(body.count) || 2, 1), 20);

  const roster = await prisma.meetingParticipant.findMany({
    where: { meetingId: params.id, status: "admitted", leftAt: null, userId: { not: meeting.hostId } },
  });

  const rooms = [];
  for (let i = 0; i < count; i++) {
    const roomCode = await uniqueRoomCode();
    const room = await prisma.meeting.create({
      data: {
        roomCode,
        title: `${meeting.title || "Meeting"} -- Breakout Room ${i + 1}`,
        hostId: meeting.hostId,
        parentMeetingId: meeting.id,
      },
    });
    rooms.push(room);
  }

  // Round-robin assignment -- each admitted participant gets pre-created
  // into one child meeting, then told (via a targeted control signal in
  // the *parent* meeting, which they're still polling) which room to join.
  for (let i = 0; i < roster.length; i++) {
    const room = rooms[i % rooms.length];
    await prisma.meetingParticipant.create({
      data: { meetingId: room.id, userId: roster[i].userId, role: "participant", status: "admitted" },
    });
    await sendMeetingControlSignal(meeting.id, userId, roster[i].userId, "breakout-assign", {
      roomCode: room.roomCode,
      title: room.title,
    });
  }

  await logMeetingAction(meeting.id, userId, "create-breakout-rooms", `${count} rooms`);

  return NextResponse.json(
    rooms.map((r) => ({ id: r.id, roomCode: r.roomCode, title: r.title, participantCount: 0 })),
    { status: 201 }
  );
}
