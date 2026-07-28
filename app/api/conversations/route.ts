import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// List conversations the signed-in user is part of, most recently active first.
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;

  const memberships = await prisma.conversationParticipant.findMany({
    where: { userId },
    include: {
      conversation: {
        include: {
          participants: { include: { user: true } },
          messages: { orderBy: { createdAt: "desc" }, take: 1 },
        },
      },
    },
  });

  const conversations = memberships
    .map((m) => m.conversation)
    .sort((a, b) => {
      const aTime = a.messages[0]?.createdAt ?? a.createdAt;
      const bTime = b.messages[0]?.createdAt ?? b.createdAt;
      return new Date(bTime).getTime() - new Date(aTime).getTime();
    });

  return NextResponse.json({ conversations, userId });
}

// Find or create a 1:1 conversation with another user, OR create a
// brand-new named group chat (team channel) with several other people.
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;

  const body = await req.json();

  // Group chat: body.userIds (2+ other people) + a name. Unlike 1:1 DMs,
  // group chats are never deduped/reused -- each "Create channel" makes a
  // fresh conversation, same as Slack channels or a new WhatsApp group.
  if (Array.isArray(body.userIds)) {
    const otherIds = Array.from(
      new Set((body.userIds as unknown[]).filter((id): id is string => typeof id === "string" && id !== userId))
    );
    if (otherIds.length < 2) {
      return NextResponse.json(
        { error: "Pick at least 2 other people for a group chat" },
        { status: 400 }
      );
    }
    const name = (body.name ?? "").trim();
    if (!name) {
      return NextResponse.json({ error: "Give the channel a name" }, { status: 400 });
    }

    const conversation = await prisma.conversation.create({
      data: {
        isGroup: true,
        name,
        participants: {
          create: [{ userId }, ...otherIds.map((id) => ({ userId: id }))],
        },
      },
    });
    return NextResponse.json({ id: conversation.id }, { status: 201 });
  }

  const otherUserId = body.userId as string;
  if (!otherUserId || otherUserId === userId) {
    return NextResponse.json({ error: "Invalid recipient" }, { status: 400 });
  }

  // Look for an existing non-group conversation containing exactly these two.
  const existing = await prisma.conversation.findFirst({
    where: {
      isGroup: false,
      AND: [
        { participants: { some: { userId } } },
        { participants: { some: { userId: otherUserId } } },
      ],
    },
    include: { participants: true },
  });

  const match = existing?.participants.length === 2 ? existing : null;
  if (match) {
    return NextResponse.json({ id: match.id });
  }

  const conversation = await prisma.conversation.create({
    data: {
      participants: {
        create: [{ userId }, { userId: otherUserId }],
      },
    },
  });

  return NextResponse.json({ id: conversation.id }, { status: 201 });
}
