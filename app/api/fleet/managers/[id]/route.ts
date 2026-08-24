import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/requireAdmin";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const manager = await prisma.manager.findUnique({ where: { id: params.id } });
  if (!manager) {
    return NextResponse.json({ error: "Manager not found" }, { status: 404 });
  }
  return NextResponse.json(manager);
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const manager = await prisma.manager.findUnique({ where: { id: params.id } });
  if (!manager) {
    return NextResponse.json({ error: "Manager not found" }, { status: 404 });
  }

  const body = await req.json();
  const data: Record<string, unknown> = {};

  if (body.name !== undefined) data.name = String(body.name).trim();
  if (body.position !== undefined) data.position = body.position || null;
  if (body.department !== undefined) data.department = body.department || null;
  if (body.phone !== undefined) data.phone = body.phone || null;
  if (body.email !== undefined) data.email = body.email || null;
  if (body.employeeId !== undefined) {
    const employeeId = body.employeeId ? String(body.employeeId).trim() : null;
    if (employeeId && employeeId !== manager.employeeId) {
      const clash = await prisma.manager.findUnique({ where: { employeeId } });
      if (clash) return NextResponse.json({ error: "That employee ID is already in use" }, { status: 409 });
    }
    data.employeeId = employeeId;
  }
  if (body.status !== undefined && ["active", "inactive"].includes(body.status)) data.status = body.status;
  if (body.photoUrl !== undefined) data.photoUrl = body.photoUrl || null;
  if (body.notes !== undefined) data.notes = body.notes || null;

  const updated = await prisma.manager.update({ where: { id: params.id }, data });
  return NextResponse.json(updated);
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const manager = await prisma.manager.findUnique({ where: { id: params.id } });
  if (!manager) {
    return NextResponse.json({ error: "Manager not found" }, { status: 404 });
  }

  await prisma.manager.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
