import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireFleetManager } from "@/lib/requireFleetManager";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const ticket = await prisma.eTicket.findUnique({
    where: { id: params.id },
    include: {
      vehicle: true,
      previousTicket: { select: { id: true, serialNo: true } },
      drivers: { include: { driver: true }, orderBy: { slotNo: "asc" } },
      authorizers: true,
      openedBy: true,
      closedBy: true,
      entries: {
        orderBy: [{ date: "asc" }, { submittedAt: "asc" }],
        include: { driver: true, submittedBy: true, confirmedBy: true },
      },
    },
  });
  if (!ticket) {
    return NextResponse.json({ error: "E-Ticket not found" }, { status: 404 });
  }
  return NextResponse.json(ticket);
}

// Header corrections + roster changes (drivers/authorizers) --
// transport-office work, same gate as opening/closing the ticket.
// vehicleId, startingOdometer, and serialNo stay fixed once the ticket
// exists (correcting those would break the previous-ticket chain and the
// running odometer math every journey entry relies on).
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireFleetManager();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const ticket = await prisma.eTicket.findUnique({ where: { id: params.id } });
  if (!ticket) {
    return NextResponse.json({ error: "E-Ticket not found" }, { status: 404 });
  }

  const body = await req.json();
  const data: Record<string, unknown> = {};
  if (body.department !== undefined) data.department = String(body.department).trim();
  if (body.ticketNo !== undefined) data.ticketNo = String(body.ticketNo).trim();
  if (body.section !== undefined) data.section = String(body.section).trim() || "Transport";
  if (body.area !== undefined) data.area = body.area || null;
  if (body.district !== undefined) data.district = body.district || null;
  if (body.notes !== undefined) data.notes = body.notes || null;

  const ops: any[] = [];

  if (Array.isArray(body.driverIds)) {
    const driverIds: string[] = body.driverIds.filter(Boolean);
    if (driverIds.length === 0) {
      return NextResponse.json({ error: "Keep at least one driver assigned" }, { status: 400 });
    }
    if (driverIds.length > 10) {
      return NextResponse.json({ error: "A ticket can hold at most 10 drivers" }, { status: 400 });
    }
    const drivers = await prisma.driver.findMany({ where: { id: { in: driverIds } } });
    if (drivers.length !== driverIds.length) {
      return NextResponse.json({ error: "One or more selected drivers weren't found" }, { status: 400 });
    }
    ops.push(prisma.eTicketDriver.deleteMany({ where: { eTicketId: params.id } }));
    ops.push(
      prisma.eTicketDriver.createMany({
        data: driverIds.map((driverId, i) => ({ eTicketId: params.id, driverId, slotNo: i + 1 })),
      })
    );
  }

  if (Array.isArray(body.authorizers)) {
    const authorizers = body.authorizers.filter((a: any) => a?.name?.trim());
    ops.push(prisma.eTicketAuthorizer.deleteMany({ where: { eTicketId: params.id } }));
    if (authorizers.length > 0) {
      ops.push(
        prisma.eTicketAuthorizer.createMany({
          data: authorizers.map((a: any) => ({
            eTicketId: params.id,
            staffNumber: a.staffNumber?.trim() || null,
            name: a.name.trim(),
            designation: a.designation?.trim() || null,
          })),
        })
      );
    }
  }

  if (Object.keys(data).length > 0) {
    ops.push(prisma.eTicket.update({ where: { id: params.id }, data }));
  }

  if (ops.length > 0) {
    await prisma.$transaction(ops);
  }

  const updated = await prisma.eTicket.findUnique({
    where: { id: params.id },
    include: { vehicle: true, drivers: { include: { driver: true } }, authorizers: true },
  });
  return NextResponse.json(updated);
}
