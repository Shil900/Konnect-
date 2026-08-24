import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { resolveMonth } from "@/lib/fleetMonth";

// Lists fuel fills, optionally scoped to a vehicle and/or a calendar
// month (?vehicleId=&month=YYYY-MM) -- the dashboard and the fuel log
// page both filter this way rather than pulling every row ever logged.
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const vehicleId = searchParams.get("vehicleId") || undefined;
  const monthParam = searchParams.get("month");

  const where: Record<string, unknown> = {};
  if (vehicleId) where.vehicleId = vehicleId;
  if (monthParam) {
    const { start, end } = resolveMonth(monthParam);
    where.date = { gte: start, lt: end };
  }

  const logs = await prisma.fuelLog.findMany({
    where,
    orderBy: { date: "desc" },
    include: { vehicle: true, driver: true, recordedBy: true },
  });
  return NextResponse.json(logs);
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;
  const body = await req.json();

  const vehicleId = body.vehicleId as string | undefined;
  const date = body.date ? new Date(body.date) : null;
  const liters = Number(body.liters);
  const pricePerLiter = Number(body.pricePerLiter);

  if (!vehicleId) {
    return NextResponse.json({ error: "A vehicle is required" }, { status: 400 });
  }
  if (!date || Number.isNaN(date.getTime())) {
    return NextResponse.json({ error: "A valid fill-up date is required" }, { status: 400 });
  }
  if (!liters || liters <= 0) {
    return NextResponse.json({ error: "Liters must be a positive number" }, { status: 400 });
  }
  if (!pricePerLiter || pricePerLiter <= 0) {
    return NextResponse.json({ error: "Price per liter must be a positive number" }, { status: 400 });
  }

  const vehicle = await prisma.vehicle.findUnique({ where: { id: vehicleId } });
  if (!vehicle) {
    return NextResponse.json({ error: "Vehicle not found" }, { status: 404 });
  }

  const odometerReading = body.odometerReading ? Number(body.odometerReading) : null;
  const totalCost = Math.round(liters * pricePerLiter * 100) / 100;

  const [fuelLog] = await prisma.$transaction([
    prisma.fuelLog.create({
      data: {
        vehicleId,
        driverId: body.driverId || null,
        date,
        liters,
        pricePerLiter,
        totalCost,
        odometerReading,
        station: body.station || null,
        notes: body.notes || null,
        recordedById: userId,
      },
      include: { vehicle: true, driver: true },
    }),
    // Keep Vehicle.odometer as "latest known reading" -- only moves it
    // forward, so backfilling an older fill-up never rewinds it.
    ...(odometerReading && odometerReading > vehicle.odometer
      ? [prisma.vehicle.update({ where: { id: vehicleId }, data: { odometer: odometerReading } })]
      : []),
  ]);

  return NextResponse.json(fuelLog, { status: 201 });
}
