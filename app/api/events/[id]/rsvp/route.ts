import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notifyUser } from "@/lib/notify";

const VALID_STATUSES = new Set(["like", "unlike"]);

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;

  const body = await req.json();
  const status = body.status as string;
  if (!VALID_STATUSES.has(status)) {
    return NextResponse.json({ error: "Invalid RSVP status" }, { status: 400 });
  }

  const attendee = await prisma.eventAttendee.upsert({
    where: { eventId_userId: { eventId: params.id, userId } },
    update: { status },
    create: { eventId: params.id, userId, status },
  });

  if (status === "like") {
    const event = await prisma.event.findUnique({ where: { id: params.id }, select: { authorId: true, title: true } });
    if (event) {
      const responder = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
      await notifyUser({
        recipientId: event.authorId,
        actorId: userId,
        type: "event",
        message: `${responder?.name ?? "Someone"} is going to ${event.title}`,
        link: "/events",
      });
    }
  }

  return NextResponse.json(attendee);
}
