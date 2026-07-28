import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/requireAdmin";
import { notifyUser } from "@/lib/notify";

// Moves an employee into a different department (or clears it with an
// empty string). This only touches the free-text `team` field on the
// user -- it doesn't add/remove them from the department's GroupMember
// list, since not everyone in a department has necessarily joined its
// community page. Keeping the two independent avoids a management action
// silently changing someone's community memberships too.
export async function POST(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin.ok) {
    return NextResponse.json({ error: admin.error }, { status: admin.status });
  }

  const body = await req.json();
  const userId = body.userId as string;
  const department = (body.department ?? "").trim();
  if (!userId) {
    return NextResponse.json({ error: "userId is required" }, { status: 400 });
  }

  const user = await prisma.user.update({
    where: { id: userId },
    data: { team: department || null },
  });

  await notifyUser({
    recipientId: user.id,
    actorId: admin.userId,
    type: "admin",
    message: department ? `You were moved to ${department}` : "You were removed from your department",
    link: `/profile/${user.id}`,
  });

  return NextResponse.json({ id: user.id, team: user.team });
}
