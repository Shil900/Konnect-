import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireFleetManager } from "@/lib/requireFleetManager";

// Paper form step 5: "e-ticket closed at the end of the month." Closing
// requires every journey line to be confirmed first (step 4 -- "Transport
// officer confirms data and updates e-ticket line") so a closed ticket's
// totals are always the transport office's signed-off figures, not
// whatever a driver typed in. An admin can override with force:true for
// a genuinely stuck line (e.g. the driver who submitted it left).
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireFleetManager();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const ticket = await prisma.eTicket.findUnique({
    where: { id: params.id },
    include: { entries: { select: { confirmed: true } } },
  });
  if (!ticket) {
    return NextResponse.json({ error: "E-Ticket not found" }, { status: 404 });
  }
  if (ticket.status === "closed") {
    return NextResponse.json({ error: "This ticket is already closed" }, { status: 400 });
  }

  const body = await req.json().catch(() => ({}));
  const unconfirmedCount = ticket.entries.filter((e) => !e.confirmed).length;
  if (unconfirmedCount > 0 && !(body.force && auth.user.isAdmin)) {
    return NextResponse.json(
      { error: `${unconfirmedCount} journey ${unconfirmedCount === 1 ? "line is" : "lines are"} not yet confirmed. Confirm every line before closing.` },
      { status: 400 }
    );
  }

  const closed = await prisma.eTicket.update({
    where: { id: params.id },
    data: { status: "closed", closedById: auth.userId, closedAt: new Date() },
  });
  return NextResponse.json(closed);
}
