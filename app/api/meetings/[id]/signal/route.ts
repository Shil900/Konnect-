import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireMeetingParticipant } from "@/lib/meetingHelpers";

// Relays one WebRTC signaling message (offer/answer/ICE candidate) so the
// intended peer picks it up on their next poll.
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;

  // Was previously reachable by any signed-in employee for any meeting id,
  // letting someone who was never invited inject or eavesdrop on WebRTC
  // signaling for a call they don't belong to. By the time a client calls
  // this route it's already called /join, which is what actually creates
  // the participant row -- so requiring one here doesn't break real usage.
  const check = await requireMeetingParticipant(params.id, userId);
  if ("error" in check) {
    return NextResponse.json({ error: check.error }, { status: 403 });
  }

  const body = await req.json();
  const { type, targetId, payload } = body as {
    type: string;
    targetId?: string | null;
    payload: unknown;
  };

  if (!type || payload === undefined) {
    return NextResponse.json({ error: "type and payload are required" }, { status: 400 });
  }

  const signal = await prisma.meetingSignal.create({
    data: {
      meetingId: params.id,
      senderId: userId,
      targetId: targetId ?? null,
      type,
      payload: JSON.stringify(payload),
    },
  });

  return NextResponse.json({ id: signal.id }, { status: 201 });
}
