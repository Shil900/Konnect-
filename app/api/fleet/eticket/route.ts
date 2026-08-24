import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireFleetManager } from "@/lib/requireFleetManager";
import { nextETicketSerial } from "@/lib/eticketSerial";

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const vehicleId = searchParams.get("vehicleId") || undefined;
  const status = searchParams.get("status") || undefined;

  const tickets = await prisma.eTicket.findMany({
    where: {
      ...(vehicleId ? { vehicleId } : {}),
      ...(status ? { status } : {}),
    },
    orderBy: { openedAt: "desc" },
    include: {
      vehicle: true,
      drivers: { include: { driver: true } },
      entries: { select: { id: true, confirmed: true, kilometresOfJourney: true } },
    },
  });
  return NextResponse.json(tickets);
}

// Opening a ticket is transport-office work (paper form step 1: "Transport
// officer opens e-ticket at the beginning of the month") -- gated to
// requireFleetManager rather than any signed-in user, unlike Vehicle/
// Driver/Manager records which anyone can add.
export async function POST(req: NextRequest) {
  const auth = await requireFleetManager();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const body = await req.json();
  const vehicleId = body.vehicleId as string | undefined;
  const department = (body.department ?? "").trim();
  const ticketNo = (body.ticketNo ?? "").trim();
  const driverIds: string[] = Array.isArray(body.driverIds) ? body.driverIds.filter(Boolean) : [];
  const authorizers: Array<{ staffNumber?: string; name: string; designation?: string }> = Array.isArray(body.authorizers)
    ? body.authorizers.filter((a: any) => a?.name?.trim())
    : [];

  if (!vehicleId) {
    return NextResponse.json({ error: "A vehicle is required" }, { status: 400 });
  }
  if (!department) {
    return NextResponse.json({ error: "Department is required" }, { status: 400 });
  }
  if (!ticketNo) {
    return NextResponse.json({ error: "Ticket No. is required" }, { status: 400 });
  }
  if (driverIds.length === 0) {
    return NextResponse.json({ error: "Assign at least one driver" }, { status: 400 });
  }
  if (driverIds.length > 10) {
    return NextResponse.json({ error: "A ticket can hold at most 10 drivers, same as the paper form" }, { status: 400 });
  }

  const vehicle = await prisma.vehicle.findUnique({ where: { id: vehicleId } });
  if (!vehicle) {
    return NextResponse.json({ error: "Vehicle not found" }, { status: 404 });
  }

  const drivers = await prisma.driver.findMany({ where: { id: { in: driverIds } } });
  if (drivers.length !== driverIds.length) {
    return NextResponse.json({ error: "One or more selected drivers weren't found" }, { status: 400 });
  }

  const previousTicket = await prisma.eTicket.findFirst({
    where: { vehicleId },
    orderBy: { openedAt: "desc" },
  });

  const serialNo = await nextETicketSerial();

  const ticket = await prisma.eTicket.create({
    data: {
      serialNo,
      department,
      ticketNo,
      section: body.section?.trim() || "Transport",
      vehicleId,
      area: body.area || null,
      district: body.district || null,
      startingOdometer: vehicle.odometer,
      previousTicketId: previousTicket?.id ?? null,
      openedById: auth.userId,
      notes: body.notes || null,
      drivers: { create: driverIds.map((driverId, i) => ({ driverId, slotNo: i + 1 })) },
      authorizers: {
        create: authorizers.map((a) => ({
          staffNumber: a.staffNumber?.trim() || null,
          name: a.name.trim(),
          designation: a.designation?.trim() || null,
        })),
      },
    },
    include: { vehicle: true, drivers: { include: { driver: true } }, authorizers: true },
  });

  return NextResponse.json(ticket, { status: 201 });
}
