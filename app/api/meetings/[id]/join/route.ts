import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Marks the signed-in user as present in the room and broadcasts a "join"
// signal so everyone already there knows to open a peer connection to
// them -- unless a waiting room is enabled, in which case they're parked
// with status "waiting" and no signal goes out until the host admits
// them (see /api/meetings/[id]/host-action, action "admit").
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const meeting = await prisma.meeting.findUnique({ where: { id: params.id } });
  if (!meeting) {
    return NextResponse.json({ error: "Meeting not found" }, { status: 404 });
  }
  const isHost = meeting.hostId === userId;

  // A host-removed participant can't just rejoin by hitting the same link.
  const removed = await prisma.meetingParticipant.findFirst({
    where: { meetingId: params.id, userId, status: "removed" },
  });
  if (removed && !isHost) {
    return NextResponse.json({ error: "You were removed from this meeting by the host." }, { status: 403 });
  }

  if (meeting.locked && !isHost) {
    return NextResponse.json({ error: "This meeting is locked -- ask the host to unlock it." }, { status: 403 });
  }

  if (meeting.password && !isHost) {
    const body = await req.json().catch(() => ({}));
    if ((body.password ?? "") !== meeting.password) {
      return NextResponse.json({ error: "Incorrect meeting password." }, { status: 403 });
    }
  }

  const existing = await prisma.meetingParticipant.findFirst({
    where: { meetingId: params.id, userId, leftAt: null, status: { not: "removed" } },
  });

  const useWaitingRoom = meeting.waitingRoomEnabled && !isHost;
  const status = useWaitingRoom ? "waiting" : "admitted";

  if (!existing) {
    await prisma.meetingParticipant.create({
      data: { meetingId: params.id, userId, role: isHost ? "host" : "participant", status },
    });
  } else if (existing.status === "waiting" && !useWaitingRoom) {
    // Rejoining after already having been admitted once (e.g. the host
    // turned off the waiting room mid-meeting) -- let them straight in.
    await prisma.meetingParticipant.update({ where: { id: existing.id }, data: { status: "admitted" } });
  }

  if (!useWaitingRoom) {
    await prisma.meetingSignal.create({
      data: {
        meetingId: params.id,
        senderId: userId,
        targetId: null,
        type: "join",
        payload: JSON.stringify({ name: user.name, avatarInitials: user.avatarInitials ?? null }),
      },
    });
  }

  return NextResponse.json({ status });
}
