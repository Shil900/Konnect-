import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notifyUser } from "@/lib/notify";

// Admin adds a specific person to the group directly -- deliberately
// bypasses the group's own age/gender eligibility rules (see
// lib/groupEligibility.ts), since an admin doing this by hand is an
// explicit, accountable override (e.g. a program coordinator who doesn't
// personally meet Y-GEN's age cutoff but needs to help run it).
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const adminId = (session.user as any).id as string;
  const admin = await prisma.user.findUnique({ where: { id: adminId }, select: { isAdmin: true } });
  if (!admin?.isAdmin) {
    return NextResponse.json({ error: "Only admins can add members directly." }, { status: 403 });
  }

  const body = await req.json();
  const targetUserId = body.userId as string;
  if (!targetUserId) {
    return NextResponse.json({ error: "userId is required" }, { status: 400 });
  }

  const [group, targetUser] = await Promise.all([
    prisma.group.findUnique({ where: { id: params.id } }),
    prisma.user.findUnique({ where: { id: targetUserId } }),
  ]);
  if (!group || !targetUser) {
    return NextResponse.json({ error: "Group or user not found" }, { status: 404 });
  }

  const member = await prisma.groupMember.upsert({
    where: { groupId_userId: { groupId: params.id, userId: targetUserId } },
    update: {},
    create: { groupId: params.id, userId: targetUserId },
  });

  await notifyUser({
    recipientId: targetUserId,
    actorId: adminId,
    type: "group",
    message: `You were added to ${group.name}`,
    link: `/groups/${group.id}`,
  });

  return NextResponse.json(member, { status: 201 });
}
