import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/requireAdmin";

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const log = await prisma.fuelLog.findUnique({ where: { id: params.id } });
  if (!log) {
    return NextResponse.json({ error: "Fuel log not found" }, { status: 404 });
  }

  const body = await req.json();
  const data: Record<string, unknown> = {};

  if (body.date !== undefined) {
    const date = new Date(body.date);
    if (Number.isNaN(date.getTime())) return NextResponse.json({ error: "Invalid date" }, { status: 400 });
    data.date = date;
  }
  if (body.driverId !== undefined) data.driverId = body.driverId || null;
  if (body.station !== undefined) data.station = body.station || null;
  if (body.notes !== undefined) data.notes = body.notes || null;
  if (body.odometerReading !== undefined) {
    data.odometerReading = body.odometerReading ? Number(body.odometerReading) : null;
  }

  const liters = body.liters !== undefined ? Number(body.liters) : log.liters;
  const pricePerLiter = body.pricePerLiter !== undefined ? Number(body.pricePerLiter) : log.pricePerLiter;
  if (body.liters !== undefined || body.pricePerLiter !== undefined) {
    if (!liters || liters <= 0) return NextResponse.json({ error: "Liters must be a positive number" }, { status: 400 });
    if (!pricePerLiter || pricePerLiter <= 0) {
      return NextResponse.json({ error: "Price per liter must be a positive number" }, { status: 400 });
    }
    data.liters = liters;
    data.pricePerLiter = pricePerLiter;
    data.totalCost = Math.round(liters * pricePerLiter * 100) / 100;
  }

  const updated = await prisma.fuelLog.update({
    where: { id: params.id },
    data,
    include: { vehicle: true, driver: true },
  });

  if (typeof data.odometerReading === "number" && data.odometerReading > updated.vehicle.odometer) {
    await prisma.vehicle.update({ where: { id: updated.vehicleId }, data: { odometer: data.odometerReading } });
  }

  return NextResponse.json(updated);
}

// Admin-only -- a fuel entry feeds directly into month-end totals, so
// removing one shouldn't be a click any signed-in user can make.
export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const log = await prisma.fuelLog.findUnique({ where: { id: params.id } });
  if (!log) {
    return NextResponse.json({ error: "Fuel log not found" }, { status: 404 });
  }

  await prisma.fuelLog.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
