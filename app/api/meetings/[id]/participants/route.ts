import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireMeetingParticipant } from "@/lib/meetingHelpers";

// The current active roster -- used when a client first joins to know who
// they need to open a peer connection to (in addition to reacting to
// "join" broadcasts from people who arrive after them).
export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;

  // Was previously readable by any signed-in employee for any meeting id
  // (names + roles of everyone in a call they may never have been invited
  // to). Only called client-side after /join/admission (see
  // MeetingRoom.tsx's beginLiveSession), so this doesn't affect real usage.
  const check = await requireMeetingParticipant(params.id, userId);
  if ("error" in check) {
    return NextResponse.json({ error: check.error }, { status: 403 });
  }

  // Only "admitted" -- someone still sitting in the waiting room
  // shouldn't be offered a WebRTC connection or show up in the roster
  // yet (see waitingRoomEnabled in the join route).
  const participants = await prisma.meetingParticipant.findMany({
    where: { meetingId: params.id, leftAt: null, status: "admitted" },
    include: { user: true },
    orderBy: { joinedAt: "asc" },
  });

  return NextResponse.json(
    participants.map((p) => ({
      userId: p.userId,
      name: p.user.name,
      avatarInitials: p.user.avatarInitials,
      role: p.role,
    }))
  );
}
