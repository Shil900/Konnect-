import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

// Paper form steps 2-3: the vehicle is assigned to a driver, and the
// driver inputs journey details and submits. Open to any signed-in
// employee (same self-service spirit as the rest of the fleet module) --
// it's the transport office's confirm step (see [entryId]/route.ts) that
// gives a line the officer's sign-off, not who's allowed to type it in.
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;

  const ticket = await prisma.eTicket.findUnique({
    where: { id: params.id },
    include: { drivers: true },
  });
  if (!ticket) {
    return NextResponse.json({ error: "E-Ticket not found" }, { status: 404 });
  }
  if (ticket.status !== "open") {
    return NextResponse.json({ error: "This ticket is closed -- journeys can no longer be logged against it" }, { status: 400 });
  }

  const body = await req.json();
  const date = body.date ? new Date(body.date) : null;
  const journeyDetails = (body.journeyDetails ?? "").trim();
  const speedoReadingEnd = Number(body.speedoReadingEnd);

  if (!date || Number.isNaN(date.getTime())) {
    return NextResponse.json({ error: "A valid journey date is required" }, { status: 400 });
  }
  if (!journeyDetails) {
    return NextResponse.json({ error: "Journey details / route are required" }, { status: 400 });
  }
  if (!Number.isFinite(speedoReadingEnd)) {
    return NextResponse.json({ error: "A valid speedo reading is required" }, { status: 400 });
  }
  if (body.driverId && !ticket.drivers.some((d) => d.driverId === body.driverId)) {
    return NextResponse.json({ error: "That driver isn't assigned to this ticket" }, { status: 400 });
  }
  for (const [label, value] of [["Time out", body.timeOut], ["Time in", body.timeIn]] as const) {
    if (value && !TIME_RE.test(value)) {
      return NextResponse.json({ error: `${label} must be a valid time (HH:MM)` }, { status: 400 });
    }
  }

  // Last known reading for this ticket -- the most recently dated entry's
  // speedoReadingEnd, falling back to the ticket's opening reading. This
  // is what kilometresOfJourney is measured from, so per-vehicle/cost
  // centre mileage totals always add up across the whole ticket.
  const lastEntry = await prisma.eTicketEntry.findFirst({
    where: { eTicketId: params.id },
    orderBy: [{ date: "desc" }, { submittedAt: "desc" }],
  });
  const lastKnownReading = lastEntry?.speedoReadingEnd ?? ticket.startingOdometer;

  if (speedoReadingEnd < lastKnownReading) {
    return NextResponse.json(
      { error: `Speedo reading can't be less than the last recorded reading (${lastKnownReading.toLocaleString("en-KE")} km)` },
      { status: 400 }
    );
  }

  const [entry] = await prisma.$transaction([
    prisma.eTicketEntry.create({
      data: {
        eTicketId: params.id,
        date,
        driverId: body.driverId || null,
        journeyDetails,
        authorizedBy: body.authorizedBy?.trim() || null,
        oilDrawn: body.oilDrawn ? Number(body.oilDrawn) : null,
        fuelDrawn: body.fuelDrawn ? Number(body.fuelDrawn) : null,
        lpoNo: body.lpoNo || null,
        timeOut: body.timeOut || null,
        timeIn: body.timeIn || null,
        speedoReadingEnd,
        kilometresOfJourney: Math.round((speedoReadingEnd - lastKnownReading) * 10) / 10,
        costCentre: body.costCentre || null,
        workflowNo: body.workflowNo || null,
        postingNo: body.postingNo || null,
        submittedById: userId,
      },
      include: { driver: true, submittedBy: true },
    }),
    prisma.vehicle.update({ where: { id: ticket.vehicleId }, data: { odometer: speedoReadingEnd } }),
  ]);

  return NextResponse.json(entry, { status: 201 });
}
