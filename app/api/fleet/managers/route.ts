import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Fleet management staff directory -- fleet managers, transport officers,
// operations supervisors. Its own record rather than reusing
// User.isAdmin, since running the fleet day-to-day and having
// system-admin rights on the whole app are different things.
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const managers = await prisma.manager.findMany({ orderBy: { name: "asc" } });
  return NextResponse.json(managers);
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;
  const body = await req.json();

  const name = (body.name ?? "").trim();
  if (!name) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }

  const employeeId = body.employeeId ? String(body.employeeId).trim() : null;
  if (employeeId) {
    const existing = await prisma.manager.findUnique({ where: { employeeId } });
    if (existing) {
      return NextResponse.json({ error: "A manager with that employee ID already exists" }, { status: 409 });
    }
  }

  const manager = await prisma.manager.create({
    data: {
      name,
      position: body.position || null,
      department: body.department || null,
      phone: body.phone || null,
      email: body.email || null,
      employeeId,
      status: ["active", "inactive"].includes(body.status) ? body.status : "active",
      photoUrl: body.photoUrl || null,
      notes: body.notes || null,
      createdById: userId,
    },
  });

  return NextResponse.json(manager, { status: 201 });
}
