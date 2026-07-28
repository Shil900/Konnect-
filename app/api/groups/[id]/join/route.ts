import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkGroupEligibility } from "@/lib/groupEligibility";
import { notifyUsers } from "@/lib/notify";

// Self-service join -- enforces the group's own eligibility rules (age/
// gender), if it has any. An admin adding someone directly via
// /api/groups/[id]/members bypasses this check on purpose.
export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;

  const [group, me] = await Promise.all([
    prisma.group.findUnique({ where: { id: params.id } }),
    prisma.user.findUnique({ where: { id: userId }, select: { dateOfBirth: true, gender: true } }),
  ]);
  if (!group) {
    return NextResponse.json({ error: "Group not found" }, { status: 404 });
  }

  const { eligible, reason } = checkGroupEligibility(group, {
    dateOfBirth: me?.dateOfBirth ?? null,
    gender: me?.gender ?? null,
  });
  if (!eligible) {
    return NextResponse.json({ error: reason ?? "You're not eligible to join this group." }, { status: 403 });
  }

  const member = await prisma.groupMember.upsert({
    where: { groupId_userId: { groupId: params.id, userId } },
    update: {},
    create: { groupId: params.id, userId },
  });

  // Let the group's leaders know who's joining -- skip this for huge
  // public groups with no leaders assigned, so it only fires where
  // there's actually someone meant to see it.
  const leaders = await prisma.groupMember.findMany({
    where: { groupId: params.id, role: "leader" },
    select: { userId: true },
  });
  if (leaders.length > 0) {
    const joiner = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
    await notifyUsers(
      leaders.map((l) => l.userId),
      {
        actorId: userId,
        type: "group",
        message: `${joiner?.name ?? "Someone"} joined ${group.name}`,
        link: `/groups/${group.id}`,
      }
    );
  }

  return NextResponse.json(member, { status: 201 });
}
