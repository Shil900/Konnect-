import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notifyUser } from "@/lib/notify";

const VALID_STATUSES = ["submitted", "under_review", "approved", "declined", "implemented"];

// Only admins progress an idea through the review pipeline -- same
// admin-only pattern used for circulars/emergencies, checked server-side
// rather than trusting anything the client claims.
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;
  const me = await prisma.user.findUnique({ where: { id: userId }, select: { isAdmin: true } });
  if (!me?.isAdmin) {
    return NextResponse.json({ error: "Only admins can update idea status" }, { status: 403 });
  }

  const body = await req.json();
  const status = body.status as string;
  if (!VALID_STATUSES.includes(status)) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

  const idea = await prisma.idea.update({ where: { id: params.id }, data: { status } });

  await notifyUser({
    recipientId: idea.authorId,
    actorId: userId,
    type: "idea",
    message: `Your idea "${idea.title}" was marked ${status.replace("_", " ")}`,
    link: "/ideas",
  });

  return NextResponse.json(idea);
}
