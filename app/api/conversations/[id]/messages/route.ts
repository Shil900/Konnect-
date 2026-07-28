import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getIO } from "@/lib/socketServer";
import { notifyUsers } from "@/lib/notify";

async function assertParticipant(conversationId: string, userId: string) {
  const membership = await prisma.conversationParticipant.findUnique({
    where: { conversationId_userId: { conversationId, userId } },
  });
  return Boolean(membership);
}

// List messages, optionally only those newer than ?since=<ISO timestamp>
// so the thread page can poll cheaply instead of re-fetching everything.
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;

  if (!(await assertParticipant(params.id, userId))) {
    return NextResponse.json({ error: "Not a participant" }, { status: 403 });
  }

  const since = req.nextUrl.searchParams.get("since");

  const messages = await prisma.message.findMany({
    where: {
      conversationId: params.id,
      ...(since ? { createdAt: { gt: new Date(since) } } : {}),
    },
    orderBy: { createdAt: "asc" },
    include: { sender: true },
    take: 200,
  });

  await prisma.conversationParticipant.update({
    where: { conversationId_userId: { conversationId: params.id, userId } },
    data: { lastReadAt: new Date() },
  });

  return NextResponse.json(messages);
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;

  if (!(await assertParticipant(params.id, userId))) {
    return NextResponse.json({ error: "Not a participant" }, { status: 403 });
  }

  const body = await req.json();
  const content = (body.content ?? "").trim();
  if (!content) {
    return NextResponse.json({ error: "Message can't be empty" }, { status: 400 });
  }

  const message = await prisma.message.create({
    data: { conversationId: params.id, senderId: userId, content },
    include: { sender: true },
  });

  await prisma.conversationParticipant.update({
    where: { conversationId_userId: { conversationId: params.id, userId } },
    data: { lastReadAt: new Date() },
  });

  // Push the new message live to anyone with the thread open, and a
  // lighter "your inbox changed" event to every participant's personal
  // room so the Messages list can reorder/update its preview even if
  // they're not currently viewing this conversation.
  const io = getIO();
  const participants = await prisma.conversationParticipant.findMany({
    where: { conversationId: params.id },
    select: { userId: true },
  });

  if (io) {
    const payload = {
      id: message.id,
      content: message.content,
      createdAt: message.createdAt.toISOString(),
      senderId: message.senderId,
      sender: { name: message.sender.name, avatarInitials: message.sender.avatarInitials },
    };
    io.to(`conversation:${params.id}`).emit("message:new", payload);

    for (const p of participants) {
      io.to(`user:${p.userId}`).emit("conversation:update", {
        conversationId: params.id,
        lastMessage: message.content,
        senderId: message.senderId,
        createdAt: message.createdAt.toISOString(),
      });
    }
  }

  // A live socket event is only useful if you happen to be online right
  // now -- a real Notification row means you'll still see "you have a new
  // message" later too, same as every other notification type. Kept
  // outside the `if (io)` block above since the DB write shouldn't depend
  // on the socket layer being up.
  const others = participants.map((p) => p.userId).filter((id) => id !== userId);
  if (others.length > 0) {
    await notifyUsers(others, {
      actorId: userId,
      type: "message",
      message: `${message.sender.name}: ${message.content.slice(0, 80)}`,
      link: `/messages/${params.id}`,
    });
  }

  return NextResponse.json(message, { status: 201 });
}
