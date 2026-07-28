import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Polled by a client parked in the waiting room to find out once the
// host admits them; also used to check my own role (host/cohost/
// participant) for showing the right moderation controls in the room UI.
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;

  const meeting = await prisma.meeting.findUnique({ where: { id: params.id } });
  if (!meeting) {
    return NextResponse.json({ error: "Meeting not found" }, { status: 404 });
  }

  const participant = await prisma.meetingParticipant.findFirst({
    where: { meetingId: params.id, userId },
    orderBy: { joinedAt: "desc" },
  });

  return NextResponse.json({
    status: participant?.status ?? null,
    role: meeting.hostId === userId ? "host" : participant?.role ?? "participant",
    locked: meeting.locked,
    endedAt: meeting.endedAt,
  });
}
