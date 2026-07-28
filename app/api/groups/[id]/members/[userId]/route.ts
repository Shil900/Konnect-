import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { notifyUser } from "@/lib/notify";
import { requireAdmin } from "@/lib/requireAdmin";

// Promote/demote a member -- the only way anyone becomes a group
// "leader," per the group needing admin-assigned leadership rather than
// members self-appointing.
export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string; userId: string } }
) {
  // Previously a locally-defined duplicate of lib/requireAdmin.ts's
  // helper -- consolidated onto the shared one so this route can't
  // silently drift from it.
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const body = await req.json();
  const role = body.role === "leader" ? "leader" : "member";

  const member = await prisma.groupMember.update({
    where: { groupId_userId: { groupId: params.id, userId: params.userId } },
    data: { role },
  });

  const group = await prisma.group.findUnique({ where: { id: params.id }, select: { name: true } });
  await notifyUser({
    recipientId: params.userId,
    actorId: auth.userId,
    type: "group",
    message:
      role === "leader"
        ? `You were made a leader of ${group?.name ?? "a group"}`
        : `You're no longer a leader of ${group?.name ?? "a group"}`,
    link: `/groups/${params.id}`,
  });

  return NextResponse.json(member);
}

// Remove a member entirely (admin moderation, distinct from a member
// leaving on their own via /api/groups/[id]/leave).
export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string; userId: string } }
) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  await prisma.groupMember.deleteMany({ where: { groupId: params.id, userId: params.userId } });

  const group = await prisma.group.findUnique({ where: { id: params.id }, select: { name: true } });
  await notifyUser({
    recipientId: params.userId,
    actorId: auth.userId,
    type: "group",
    message: `You were removed from ${group?.name ?? "a group"}`,
    link: "/directory?tab=groups",
  });

  return NextResponse.json({ ok: true });
}
