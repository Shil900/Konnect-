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

  const vehicle = await prisma.vehicle.findUnique({
    where: { id: params.id },
    include: {
      assignedDriver: true,
      createdBy: true,
      fuelLogs: { orderBy: { date: "desc" }, include: { driver: true, recordedBy: true } },
    },
  });
  if (!vehicle) {
    return NextResponse.json({ error: "Vehicle not found" }, { status: 404 });
  }
  return NextResponse.json(vehicle);
}

// Editing is open to any signed-in employee (fleet records are filled in
// and kept up to date by whoever's using the vehicle, not just admins);
// deleting is admin-only since it also wipes that vehicle's fuel history.
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const vehicle = await prisma.vehicle.findUnique({ where: { id: params.id } });
  if (!vehicle) {
    return NextResponse.json({ error: "Vehicle not found" }, { status: 404 });
  }

  const body = await req.json();
  const data: Record<string, unknown> = {};

  if (body.regNumber !== undefined) {
    const regNumber = String(body.regNumber).trim().toUpperCase();
    if (!regNumber) return NextResponse.json({ error: "Registration number is required" }, { status: 400 });
    if (regNumber !== vehicle.regNumber) {
      const clash = await prisma.vehicle.findUnique({ where: { regNumber } });
      if (clash) return NextResponse.json({ error: "That registration number is already in use" }, { status: 409 });
    }
    data.regNumber = regNumber;
  }
  if (body.make !== undefined) data.make = String(body.make).trim();
  if (body.model !== undefined) data.model = String(body.model).trim();
  if (body.year !== undefined) data.year = body.year ? Number(body.year) : null;
  if (body.type !== undefined) data.type = body.type || null;
  if (body.capacityTons !== undefined) data.capacityTons = body.capacityTons ? Number(body.capacityTons) : null;
  if (body.status !== undefined && ["active", "maintenance", "inactive"].includes(body.status)) {
    data.status = body.status;
  }
  if (body.odometer !== undefined) data.odometer = Number(body.odometer);
  if (body.nextServiceOdometer !== undefined) {
    data.nextServiceOdometer = body.nextServiceOdometer ? Number(body.nextServiceOdometer) : null;
  }
  if (body.assignedDriverId !== undefined) data.assignedDriverId = body.assignedDriverId || null;
  if (body.notes !== undefined) data.notes = body.notes || null;

  const updated = await prisma.vehicle.update({
    where: { id: params.id },
    data,
    include: { assignedDriver: true },
  });
  return NextResponse.json(updated);
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const vehicle = await prisma.vehicle.findUnique({ where: { id: params.id } });
  if (!vehicle) {
    return NextResponse.json({ error: "Vehicle not found" }, { status: 404 });
  }

  await prisma.$transaction([
    prisma.fuelLog.deleteMany({ where: { vehicleId: params.id } }),
    prisma.vehicle.delete({ where: { id: params.id } }),
  ]);

  return NextResponse.json({ ok: true });
}
