import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getIO } from "@/lib/socketServer";

// Official events (kind:"event" -- townhalls, trainings, company-wide
// calendar entries) are admin-only, same pattern as circulars/emergencies.
// Celebrations (kind:"celebration" -- a birthday lunch, a farewell, a team
// milestone) stay open to everyone, since those are naturally organized by
// whoever's team it is, not HR/admins.
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;

  const body = await req.json();
  const kind = body.kind === "celebration" ? "celebration" : "event";

  if (kind === "event") {
    const author = await prisma.user.findUnique({ where: { id: userId }, select: { isAdmin: true } });
    if (!author?.isAdmin) {
      return NextResponse.json(
        { error: "Only admins can post official events. Try posting a celebration instead." },
        { status: 403 }
      );
    }
  }

  const title = (body.title ?? "").trim();
  const startAt = body.startAt ? new Date(body.startAt) : null;
  if (!title) {
    return NextResponse.json({ error: "Title is required" }, { status: 400 });
  }
  if (!startAt || Number.isNaN(startAt.getTime())) {
    return NextResponse.json({ error: "A valid start date/time is required" }, { status: 400 });
  }

  const event = await prisma.event.create({
    data: {
      title,
      description: body.description || null,
      location: body.location || null,
      kind,
      startAt,
      endAt: body.endAt ? new Date(body.endAt) : null,
      authorId: userId,
      groupId: body.groupId || null,
      attendees: { create: [{ userId, status: "like" }] },
    },
    include: { author: true, attendees: true },
  });

  // Notify people about the new event/celebration -- if it's tied to a
  // group, just that group's members get pinged; otherwise (a
  // company-wide event, or a celebration open to everyone) it goes to
  // every other employee, same broadcast pattern used for emergencies.
  const recipientIds = event.groupId
    ? (
        await prisma.groupMember.findMany({
          where: { groupId: event.groupId, userId: { not: userId } },
          select: { userId: true },
        })
      ).map((m) => m.userId)
    : (
        await prisma.user.findMany({
          where: { id: { not: userId } },
          select: { id: true },
        })
      ).map((u) => u.id);

  if (recipientIds.length) {
    const message =
      kind === "event"
        ? `${event.author.name} scheduled a new event: ${title}`
        : `${event.author.name} posted a celebration: ${title}`;
    const notifType = kind === "event" ? "event" : "celebration";

    await prisma.notification.createMany({
      data: recipientIds.map((recipientId) => ({
        recipientId,
        type: notifType,
        message,
      })),
    });

    const io = getIO();
    if (io) {
      for (const recipientId of recipientIds) {
        io.to(`user:${recipientId}`).emit("notification:new", {
          id: `${event.id}-notify-${recipientId}`,
          type: notifType,
          message,
          read: false,
          createdAt: event.createdAt.toISOString(),
        });
      }
    }
  }

  return NextResponse.json(event, { status: 201 });
}
