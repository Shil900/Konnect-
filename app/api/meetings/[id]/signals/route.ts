import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireMeetingParticipant } from "@/lib/meetingHelpers";

// Polled every second or two by clients in the room. Returns signals meant
// for me (targeted at me, or broadcast) sent by someone else, since the
// given timestamp.
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;

  // Same fix as POST /signal -- only starts being polled client-side
  // after /join has already run (see MeetingRoom.tsx's beginLiveSession),
  // so requiring an admitted participant/host here doesn't affect the
  // waiting-room flow, which polls a different endpoint instead.
  const check = await requireMeetingParticipant(params.id, userId);
  if ("error" in check) {
    return NextResponse.json({ error: check.error }, { status: 403 });
  }

  const since = req.nextUrl.searchParams.get("since");

  const signals = await prisma.meetingSignal.findMany({
    where: {
      meetingId: params.id,
      senderId: { not: userId },
      OR: [{ targetId: null }, { targetId: userId }],
      ...(since ? { createdAt: { gt: new Date(since) } } : {}),
    },
    orderBy: { createdAt: "asc" },
    take: 100,
  });

  const parsed = signals.map((s) => ({
    id: s.id,
    senderId: s.senderId,
    type: s.type,
    payload: JSON.parse(s.payload),
    createdAt: s.createdAt.toISOString(),
  }));

  return NextResponse.json(parsed);
}
