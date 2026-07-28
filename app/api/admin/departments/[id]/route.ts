import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/requireAdmin";

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const admin = await requireAdmin();
  if (!admin.ok) {
    return NextResponse.json({ error: admin.error }, { status: admin.status });
  }

  const body = await req.json();
  const name = (body.name ?? "").trim();
  const description = (body.description ?? "").trim();
  if (!name) {
    return NextResponse.json({ error: "Department name is required" }, { status: 400 });
  }

  const department = await prisma.group.update({
    where: { id: params.id },
    data: { name, description: description || null },
  });

  return NextResponse.json(department);
}

// Deleting a department removes the community itself. Posts made in it are
// kept but detached (groupId set to null) rather than deleted. Employees
// whose profile still lists this department by name keep that text label --
// it just stops being a manageable/browsable community until reassigned.
export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const admin = await requireAdmin();
  if (!admin.ok) {
    return NextResponse.json({ error: admin.error }, { status: admin.status });
  }

  await prisma.post.updateMany({
    where: { groupId: params.id },
    data: { groupId: null },
  });
  await prisma.groupMember.deleteMany({ where: { groupId: params.id } });
  await prisma.group.delete({ where: { id: params.id } });

  return NextResponse.json({ ok: true });
}
