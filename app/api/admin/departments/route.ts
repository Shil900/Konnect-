import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/requireAdmin";
import { slugify } from "@/lib/slugify";

export async function POST(req: NextRequest) {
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

  const id = slugify(name, "dept");
  const existing = await prisma.group.findUnique({ where: { id } });
  if (existing) {
    return NextResponse.json({ error: "A department with that name already exists" }, { status: 409 });
  }

  const department = await prisma.group.create({
    data: {
      id,
      name,
      kind: "department",
      description: description || null,
      isPublic: true,
    },
  });

  return NextResponse.json(department, { status: 201 });
}
