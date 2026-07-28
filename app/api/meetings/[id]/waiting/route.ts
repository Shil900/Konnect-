import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireMeetingHostOrCohost } from "@/lib/meetingHelpers";

// Polled by the host/co-host's client while waitingRoomEnabled is on, to
// render the "N people waiting" panel with Admit buttons.
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;

  const auth = await requireMeetingHostOrCohost(params.id, userId, "admit");
  if ("error" in auth) {
    return NextResponse.json([]); // non-hosts just see an empty list, not an error
  }

  const waiting = await prisma.meetingParticipant.findMany({
    where: { meetingId: params.id, status: "waiting" },
    include: { user: true },
    orderBy: { joinedAt: "asc" },
  });

  return NextResponse.json(
    waiting.map((w) => ({ userId: w.userId, name: w.user.name, avatarInitials: w.user.avatarInitials }))
  );
}
