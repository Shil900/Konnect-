import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireMeetingHostOrCohost } from "@/lib/meetingHelpers";
import { getIO } from "@/lib/socketServer";

// Host/co-host only -- pins (or unpins) a chat message so it stays visible
// at the top of the panel for everyone.
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string; messageId: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const userId = (session.user as any).id as string;

  const auth = await requireMeetingHostOrCohost(params.id, userId, "pin");
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: 403 });

  const existing = await prisma.meetingChatMessage.findUnique({ where: { id: params.messageId } });
  if (!existing || existing.meetingId !== params.id) {
    return NextResponse.json({ error: "Message not found" }, { status: 404 });
  }

  const updated = await prisma.meetingChatMessage.update({
    where: { id: params.messageId },
    data: { pinned: !existing.pinned },
  });

  getIO()?.to(`meeting:${params.id}`).emit("meeting:chat:pin-update", {
    id: updated.id,
    pinned: updated.pinned,
  });

  return NextResponse.json({ ok: true, pinned: updated.pinned });
}
