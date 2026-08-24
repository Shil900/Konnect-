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

  const driver = await prisma.driver.findUnique({
    where: { id: params.id },
    include: {
      vehicles: true,
      fuelLogs: { orderBy: { date: "desc" }, include: { vehicle: true } },
    },
  });
  if (!driver) {
    return NextResponse.json({ error: "Driver not found" }, { status: 404 });
  }
  return NextResponse.json(driver);
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const driver = await prisma.driver.findUnique({ where: { id: params.id } });
  if (!driver) {
    return NextResponse.json({ error: "Driver not found" }, { status: 404 });
  }

  const body = await req.json();
  const data: Record<string, unknown> = {};

  if (body.name !== undefined) data.name = String(body.name).trim();
  if (body.licenseNumber !== undefined) {
    const licenseNumber = String(body.licenseNumber).trim().toUpperCase();
    if (!licenseNumber) return NextResponse.json({ error: "License number is required" }, { status: 400 });
    if (licenseNumber !== driver.licenseNumber) {
      const clash = await prisma.driver.findUnique({ where: { licenseNumber } });
      if (clash) return NextResponse.json({ error: "That license number is already in use" }, { status: 409 });
    }
    data.licenseNumber = licenseNumber;
  }
  if (body.licenseClass !== undefined) data.licenseClass = body.licenseClass || null;
  if (body.licenseExpiry !== undefined) data.licenseExpiry = body.licenseExpiry ? new Date(body.licenseExpiry) : null;
  if (body.phone !== undefined) data.phone = body.phone || null;
  if (body.email !== undefined) data.email = body.email || null;
  if (body.address !== undefined) data.address = body.address || null;
  if (body.status !== undefined && ["active", "inactive", "suspended"].includes(body.status)) {
    data.status = body.status;
  }
  if (body.hireDate !== undefined) data.hireDate = body.hireDate ? new Date(body.hireDate) : null;
  if (body.photoUrl !== undefined) data.photoUrl = body.photoUrl || null;
  if (body.notes !== undefined) data.notes = body.notes || null;

  const updated = await prisma.driver.update({ where: { id: params.id }, data });
  return NextResponse.json(updated);
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const driver = await prisma.driver.findUnique({ where: { id: params.id } });
  if (!driver) {
    return NextResponse.json({ error: "Driver not found" }, { status: 404 });
  }

  // Fuel logs keep the driver's fuel history even after the driver
  // record is removed (driverId is nullable), same "history over hard
  // delete" spirit as Group deletion ungrouping its posts.
  await prisma.$transaction([
    prisma.fuelLog.updateMany({ where: { driverId: params.id }, data: { driverId: null } }),
    prisma.vehicle.updateMany({ where: { assignedDriverId: params.id }, data: { assignedDriverId: null } }),
    prisma.driver.delete({ where: { id: params.id } }),
  ]);

  return NextResponse.json({ ok: true });
}
