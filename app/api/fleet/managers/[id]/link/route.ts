import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Self-service linking of a login account to a Management profile -- this
// is what makes requireFleetManager() recognize someone as real
// transport/fleet office staff (able to open/close E-Tickets, confirm
// journey entries). Deliberately self-link only (you claim "this is me"
// on your own account) rather than admin-assignable, so it can't be used
// to grant someone else's account those rights.
export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;

  const manager = await prisma.manager.findUnique({ where: { id: params.id } });
  if (!manager) {
    return NextResponse.json({ error: "Manager not found" }, { status: 404 });
  }
  if (manager.userId) {
    return NextResponse.json({ error: "This profile is already linked to an account" }, { status: 409 });
  }

  const alreadyLinked = await prisma.manager.findUnique({ where: { userId } });
  if (alreadyLinked) {
    return NextResponse.json({ error: "Your account is already linked to another management profile" }, { status: 409 });
  }

  const updated = await prisma.manager.update({ where: { id: params.id }, data: { userId } });
  return NextResponse.json(updated);
}

// Unlink -- either the linked person themselves, or an admin.
export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;

  const manager = await prisma.manager.findUnique({ where: { id: params.id } });
  if (!manager) {
    return NextResponse.json({ error: "Manager not found" }, { status: 404 });
  }

  if (manager.userId !== userId) {
    const me = await prisma.user.findUnique({ where: { id: userId }, select: { isAdmin: true } });
    if (!me?.isAdmin) {
      return NextResponse.json({ error: "Only the linked account or an admin can unlink this profile" }, { status: 403 });
    }
  }

  const updated = await prisma.manager.update({ where: { id: params.id }, data: { userId: null } });
  return NextResponse.json(updated);
}
