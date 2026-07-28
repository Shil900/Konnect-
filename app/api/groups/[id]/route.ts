import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/requireAdmin";

// Was previously unauthenticated and returned full member + post detail
// for ANY group id, public or private -- this is the same protection
// app/groups/[id]/page.tsx and lib/postVisibility.ts already give the
// feed/explore/profile views, just applied here too so this route can't
// be used to bypass it by hitting the API directly.
export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;

  const group = await prisma.group.findUnique({
    where: { id: params.id },
    include: {
      members: { include: { user: true } },
      posts: { orderBy: { createdAt: "desc" }, include: { author: true, likes: true, comments: true } },
    },
  });

  if (!group) {
    return NextResponse.json({ error: "Group not found" }, { status: 404 });
  }

  if (!group.isPublic) {
    const me = await prisma.user.findUnique({ where: { id: userId }, select: { isAdmin: true } });
    const isMember = group.members.some((m) => m.userId === userId);
    if (!me?.isAdmin && !isMember) {
      return NextResponse.json({ error: "This group is private." }, { status: 403 });
    }
  }

  return NextResponse.json(group);
}

// Admin-only. Deleting a group (a defunct department/interest group, a
// mistake, etc.) shouldn't silently wipe out everything ever posted to
// it -- posts/events/documents just get ungrouped (groupId set to null,
// so they fall back into the general feed/library) rather than deleted.
// Only the membership rows and the group record itself actually go away.
export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const group = await prisma.group.findUnique({ where: { id: params.id } });
  if (!group) {
    return NextResponse.json({ error: "Group not found" }, { status: 404 });
  }

  await prisma.$transaction([
    prisma.post.updateMany({ where: { groupId: params.id }, data: { groupId: null } }),
    prisma.event.updateMany({ where: { groupId: params.id }, data: { groupId: null } }),
    prisma.document.updateMany({ where: { groupId: params.id }, data: { groupId: null } }),
    prisma.meeting.updateMany({ where: { inviteGroupId: params.id }, data: { inviteGroupId: null } }),
    prisma.groupMember.deleteMany({ where: { groupId: params.id } }),
    prisma.group.delete({ where: { id: params.id } }),
  ]);

  return NextResponse.json({ ok: true });
}
