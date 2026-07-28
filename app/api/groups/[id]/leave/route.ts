import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Self-service leave -- always allowed, even for a leader. If that leaves
// a group with no leader at all, an admin can promote someone else via
// /api/groups/[id]/members/[userId].
export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;

  await prisma.groupMember.deleteMany({ where: { groupId: params.id, userId } });

  return NextResponse.json({ ok: true });
}
