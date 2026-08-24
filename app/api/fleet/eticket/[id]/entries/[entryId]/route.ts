import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireFleetManager } from "@/lib/requireFleetManager";
import { requireAdmin } from "@/lib/requireAdmin";

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

// Paper form step 4: "Transport officer confirms data and updates
// e-ticket line." speedoReadingEnd/kilometresOfJourney are deliberately
// not editable here -- every later entry's mileage is computed relative
// to this one, so changing it after the fact would silently throw off
// the whole ticket's running total. Everything else on the line can be
// corrected.
export async function PATCH(req: NextRequest, { params }: { params: { id: string; entryId: string } }) {
  const auth = await requireFleetManager();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const entry = await prisma.eTicketEntry.findUnique({ where: { id: params.entryId } });
  if (!entry || entry.eTicketId !== params.id) {
    return NextResponse.json({ error: "Journey entry not found" }, { status: 404 });
  }

  const body = await req.json();
  const data: Record<string, unknown> = {};

  if (body.journeyDetails !== undefined) {
    const journeyDetails = String(body.journeyDetails).trim();
    if (!journeyDetails) return NextResponse.json({ error: "Journey details can't be empty" }, { status: 400 });
    data.journeyDetails = journeyDetails;
  }
  if (body.authorizedBy !== undefined) data.authorizedBy = body.authorizedBy?.trim() || null;
  if (body.oilDrawn !== undefined) data.oilDrawn = body.oilDrawn ? Number(body.oilDrawn) : null;
  if (body.fuelDrawn !== undefined) data.fuelDrawn = body.fuelDrawn ? Number(body.fuelDrawn) : null;
  if (body.lpoNo !== undefined) data.lpoNo = body.lpoNo || null;
  for (const field of ["timeOut", "timeIn"] as const) {
    if (body[field] !== undefined) {
      if (body[field] && !TIME_RE.test(body[field])) {
        return NextResponse.json({ error: `${field === "timeOut" ? "Time out" : "Time in"} must be a valid time (HH:MM)` }, { status: 400 });
      }
      data[field] = body[field] || null;
    }
  }
  if (body.costCentre !== undefined) data.costCentre = body.costCentre || null;
  if (body.workflowNo !== undefined) data.workflowNo = body.workflowNo || null;
  if (body.postingNo !== undefined) data.postingNo = body.postingNo || null;

  if (body.confirmed === true) {
    data.confirmed = true;
    data.confirmedById = auth.userId;
    data.confirmedAt = new Date();
  } else if (body.confirmed === false) {
    data.confirmed = false;
    data.confirmedById = null;
    data.confirmedAt = null;
  }

  const updated = await prisma.eTicketEntry.update({
    where: { id: params.entryId },
    data,
    include: { driver: true, submittedBy: true, confirmedBy: true },
  });
  return NextResponse.json(updated);
}

// Admin-only, and only the most recent entry on the ticket can be
// removed -- deleting one from the middle would leave every later
// entry's kilometresOfJourney measured from a reading that no longer
// exists.
export async function DELETE(_req: NextRequest, { params }: { params: { id: string; entryId: string } }) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const entry = await prisma.eTicketEntry.findUnique({ where: { id: params.entryId } });
  if (!entry || entry.eTicketId !== params.id) {
    return NextResponse.json({ error: "Journey entry not found" }, { status: 404 });
  }

  const latest = await prisma.eTicketEntry.findFirst({
    where: { eTicketId: params.id },
    orderBy: [{ date: "desc" }, { submittedAt: "desc" }],
  });
  if (latest?.id !== entry.id) {
    return NextResponse.json(
      { error: "Only the most recent journey entry on a ticket can be deleted, to keep mileage totals consistent" },
      { status: 400 }
    );
  }

  await prisma.eTicketEntry.delete({ where: { id: params.entryId } });
  return NextResponse.json({ ok: true });
}
