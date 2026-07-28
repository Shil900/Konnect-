import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notifyUser } from "@/lib/notify";

const STANCES = ["support", "neutral", "against"];

// Poll-style voting -- one stance per person per idea (support/neutral/
// against), upserted rather than toggled: clicking a different stance
// moves your vote, same behavior as switching a poll option. Clicking
// your current stance again is a no-op (matches PollCard).
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;

  const body = await req.json();
  const stance = STANCES.includes(body.stance) ? body.stance : null;
  if (!stance) {
    return NextResponse.json({ error: "Invalid stance" }, { status: 400 });
  }

  await prisma.ideaVote.upsert({
    where: { ideaId_userId: { ideaId: params.id, userId } },
    update: { stance },
    create: { ideaId: params.id, userId, stance },
  });

  const idea = await prisma.idea.findUnique({ where: { id: params.id }, select: { authorId: true, title: true } });
  if (idea) {
    const voter = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
    await notifyUser({
      recipientId: idea.authorId,
      actorId: userId,
      type: "idea",
      message: `${voter?.name ?? "Someone"} voted "${stance}" on your idea "${idea.title}"`,
      link: "/ideas",
    });
  }

  const votes = await prisma.ideaVote.findMany({ where: { ideaId: params.id } });
  const counts = {
    support: votes.filter((v) => v.stance === "support").length,
    neutral: votes.filter((v) => v.stance === "neutral").length,
    against: votes.filter((v) => v.stance === "against").length,
  };

  return NextResponse.json({ counts, myStance: stance });
}
