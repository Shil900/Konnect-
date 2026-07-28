import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logMeetingAction } from "@/lib/meetingHelpers";

// Ends every active breakout room and recalls whoever's in one. The
// recall signal is created directly in each *child* meeting's own signal
// table (not the parent's) -- someone who already navigated into a
// breakout room is polling that child meeting's signals, not the
// parent's, so this is the only way to actually reach them.
export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const userId = (session.user as any).id as string;

  const meeting = await prisma.meeting.findUnique({ where: { id: params.id } });
  if (!meeting) return NextResponse.json({ error: "Meeting not found" }, { status: 404 });
  if (meeting.hostId !== userId) {
    return NextResponse.json({ error: "Only the host can close breakout rooms." }, { status: 403 });
  }

  const rooms = await prisma.meeting.findMany({
    where: { parentMeetingId: params.id, endedAt: null },
  });

  for (const room of rooms) {
    await prisma.meeting.update({ where: { id: room.id }, data: { endedAt: new Date() } });
    await prisma.meetingSignal.create({
      data: {
        meetingId: room.id,
        senderId: userId,
        targetId: null,
        type: "control",
        payload: JSON.stringify({ action: "recall", parentRoomCode: meeting.roomCode }),
      },
    });
  }

  await logMeetingAction(meeting.id, userId, "close-breakout-rooms", `${rooms.length} rooms`);

  return NextResponse.json({ ok: true, closed: rooms.length });
}
