import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const drivers = await prisma.driver.findMany({
    orderBy: { name: "asc" },
    include: { vehicles: true },
  });
  return NextResponse.json(drivers);
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;
  const body = await req.json();

  const name = (body.name ?? "").trim();
  const licenseNumber = (body.licenseNumber ?? "").trim().toUpperCase();
  if (!name || !licenseNumber) {
    return NextResponse.json({ error: "Name and license number are required" }, { status: 400 });
  }

  const existing = await prisma.driver.findUnique({ where: { licenseNumber } });
  if (existing) {
    return NextResponse.json({ error: "A driver with that license number already exists" }, { status: 409 });
  }

  const driver = await prisma.driver.create({
    data: {
      name,
      licenseNumber,
      licenseClass: body.licenseClass || null,
      licenseExpiry: body.licenseExpiry ? new Date(body.licenseExpiry) : null,
      phone: body.phone || null,
      email: body.email || null,
      address: body.address || null,
      status: ["active", "inactive", "suspended"].includes(body.status) ? body.status : "active",
      hireDate: body.hireDate ? new Date(body.hireDate) : null,
      photoUrl: body.photoUrl || null,
      notes: body.notes || null,
      createdById: userId,
    },
  });

  return NextResponse.json(driver, { status: 201 });
}
