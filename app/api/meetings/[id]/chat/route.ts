import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireMeetingParticipant } from "@/lib/meetingHelpers";
import { getIO } from "@/lib/socketServer";

// In-meeting chat -- history is persisted (MeetingChatMessage) so it's
// still there if someone reopens the panel or joins slightly late, but new
// messages are pushed live over the meeting's Socket.io room rather than
// polled, since chat has no WebRTC-style negotiation-ordering constraints.
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const userId = (session.user as any).id as string;

  const auth = await requireMeetingParticipant(params.id, userId);
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: 403 });

  const messages = await prisma.meetingChatMessage.findMany({
    where: { meetingId: params.id },
    include: { sender: true },
    orderBy: { createdAt: "asc" },
    take: 300,
  });

  return NextResponse.json(
    messages.map((m) => ({
      id: m.id,
      senderId: m.senderId,
      senderName: m.sender.name,
      senderInitials: m.sender.avatarInitials,
      content: m.content,
      replyToId: m.replyToId,
      pinned: m.pinned,
      fileUrl: m.fileUrl,
      fileName: m.fileName,
      fileType: m.fileType,
      createdAt: m.createdAt.toISOString(),
    }))
  );
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const userId = (session.user as any).id as string;

  const auth = await requireMeetingParticipant(params.id, userId);
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const content = String(body.content ?? "").trim();
  const fileUrl = typeof body.fileUrl === "string" ? body.fileUrl : null;
  if (!content && !fileUrl) {
    return NextResponse.json({ error: "Message can't be empty" }, { status: 400 });
  }

  const sender = await prisma.user.findUnique({ where: { id: userId } });
  const message = await prisma.meetingChatMessage.create({
    data: {
      meetingId: params.id,
      senderId: userId,
      content,
      replyToId: typeof body.replyToId === "string" ? body.replyToId : null,
      fileUrl,
      fileName: typeof body.fileName === "string" ? body.fileName : null,
      fileType: typeof body.fileType === "string" ? body.fileType : null,
    },
  });

  const payload = {
    id: message.id,
    senderId: userId,
    senderName: sender?.name ?? "Someone",
    senderInitials: sender?.avatarInitials ?? null,
    content: message.content,
    replyToId: message.replyToId,
    pinned: message.pinned,
    fileUrl: message.fileUrl,
    fileName: message.fileName,
    fileType: message.fileType,
    createdAt: message.createdAt.toISOString(),
  };

  getIO()?.to(`meeting:${params.id}`).emit("meeting:chat:new", payload);

  return NextResponse.json(payload, { status: 201 });
}
