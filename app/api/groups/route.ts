import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const VALID_KINDS = new Set(["department", "station", "interest", "affinity"]);
const VALID_GENDERS = new Set(["male", "female"]);

// Groups are admin-only to create -- same reasoning as circulars/courses/
// official events: this is an official, company-recognized group (with
// real eligibility rules and an admin-assigned leader), not a casual
// chat someone spins up on their own.
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;
  const me = await prisma.user.findUnique({ where: { id: userId }, select: { isAdmin: true } });
  if (!me?.isAdmin) {
    return NextResponse.json({ error: "Only admins can create groups." }, { status: 403 });
  }

  const body = await req.json();
  const name = (body.name ?? "").trim();
  if (!name) {
    return NextResponse.json({ error: "Name is required." }, { status: 400 });
  }
  const kind = VALID_KINDS.has(body.kind) ? body.kind : "interest";
  const genderRestriction = VALID_GENDERS.has(body.genderRestriction) ? body.genderRestriction : null;
  const minAge = Number.isFinite(Number(body.minAge)) && body.minAge !== "" ? parseInt(body.minAge, 10) : null;
  const maxAge = Number.isFinite(Number(body.maxAge)) && body.maxAge !== "" ? parseInt(body.maxAge, 10) : null;

  const group = await prisma.group.create({
    data: {
      name,
      kind,
      description: body.description || null,
      isPublic: body.isPublic ?? true,
      createdById: userId,
      minAge,
      maxAge,
      genderRestriction,
    },
  });

  return NextResponse.json(group, { status: 201 });
}
