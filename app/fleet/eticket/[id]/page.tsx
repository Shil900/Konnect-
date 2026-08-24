import { getServerSession } from "next-auth";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";
import NewETicketEntryForm from "@/components/NewETicketEntryForm";
import ETicketEntryConfirmButton from "@/components/ETicketEntryConfirmButton";
import CloseETicketButton from "@/components/CloseETicketButton";
import { formatLiters } from "@/lib/fleetMonth";

const statusStyle: Record<string, string> = {
  open: "bg-emerald-50 text-emerald-600",
  closed: "bg-gray-100 text-gray-500",
};

function fmtDate(d: Date) {
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export default async function ETicketDetailPage({ params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");
  const userId = (session.user as any).id as string;

  const [ticket, me] = await Promise.all([
    prisma.eTicket.findUnique({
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
    }),
    prisma.user.findUnique({ where: { id: userId }, include: { fleetManagerProfile: true } }),
  ]);
  if (!ticket) notFound();

  const canManage = Boolean(me?.isAdmin || me?.fleetManagerProfile?.status === "active");

  const totalKm = ticket.entries.reduce((s, e) => s + e.kilometresOfJourney, 0);
  const totalOil = ticket.entries.reduce((s, e) => s + (e.oilDrawn ?? 0), 0);
  const totalFuel = ticket.entries.reduce((s, e) => s + (e.fuelDrawn ?? 0), 0);
  const unconfirmedCount = ticket.entries.filter((e) => !e.confirmed).length;
  const lastKnownReading = ticket.entries.length > 0 ? ticket.entries[ticket.entries.length - 1].speedoReadingEnd : ticket.startingOdometer;

  const ticketDrivers = ticket.drivers.map((d) => ({ driverId: d.driverId, name: d.driver.name, slotNo: d.slotNo }));

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 max-w-3xl">
        <Link href="/fleet/eticket" className="text-xs text-gray-400 hover:text-gray-600">
          ← All E-Tickets
        </Link>

        {/* Header */}
        <div className="bg-white border border-gray-200 rounded-2xl p-5 mt-2 mb-4">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg font-semibold">{ticket.serialNo}</h1>
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${statusStyle[ticket.status]}`}>{ticket.status}</span>
              </div>
              <p className="text-sm text-gray-500">
                {ticket.department} · {ticket.section} · Ticket No. {ticket.ticketNo}
              </p>
            </div>
            {canManage && ticket.status === "open" && <CloseETicketButton eTicketId={ticket.id} serialNo={ticket.serialNo} />}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 text-sm">
            <div>
              <p className="text-xs text-gray-400">Vehicle</p>
              <Link href={`/fleet/vehicles/${ticket.vehicle.id}`} className="font-medium text-[#3B2E8C] hover:underline">
                {ticket.vehicle.regNumber}
              </Link>
              <p className="text-xs text-gray-400">{ticket.vehicle.make}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400">Area / District</p>
              <p className="font-medium">{[ticket.area, ticket.district].filter(Boolean).join(" / ") || "—"}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400">Previous W.T. No.</p>
              {ticket.previousTicket ? (
                <Link href={`/fleet/eticket/${ticket.previousTicket.id}`} className="font-medium text-[#3B2E8C] hover:underline">
                  {ticket.previousTicket.serialNo}
                </Link>
              ) : (
                <p className="font-medium">—</p>
              )}
            </div>
            <div>
              <p className="text-xs text-gray-400">Starting odometer</p>
              <p className="font-medium">{ticket.startingOdometer.toLocaleString("en-KE")} km</p>
            </div>
          </div>

          <p className="text-xs text-gray-400 mt-3">
            Opened by {ticket.openedBy.name} on {fmtDate(ticket.openedAt)}
            {ticket.closedBy && ticket.closedAt && (
              <>
                {" "}
                · Closed by {ticket.closedBy.name} on {fmtDate(ticket.closedAt)}
              </>
            )}
          </p>
          {ticket.notes && <p className="text-sm text-gray-600 mt-2 border-t border-gray-100 pt-2">{ticket.notes}</p>}
        </div>

        {/* Drivers + authorizers */}
        <div className="grid sm:grid-cols-2 gap-3 mb-4">
          <div className="bg-white border border-gray-200 rounded-2xl p-4">
            <p className="text-sm font-semibold mb-2">Assigned drivers</p>
            <div className="flex flex-col gap-1.5">
              {ticket.drivers.map((d) => (
                <Link key={d.id} href={`/fleet/drivers/${d.driverId}`} className="text-sm flex items-center gap-2 hover:underline">
                  <span className="w-5 h-5 rounded-full bg-[#3B2E8C]/10 text-[#3B2E8C] text-xs flex items-center justify-center font-semibold shrink-0">
                    {d.slotNo}
                  </span>
                  {d.driver.name}
                </Link>
              ))}
            </div>
          </div>
          <div className="bg-white border border-gray-200 rounded-2xl p-4">
            <p className="text-sm font-semibold mb-2">Authorizing officers</p>
            {ticket.authorizers.length === 0 ? (
              <p className="text-xs text-gray-400">None recorded.</p>
            ) : (
              <div className="flex flex-col gap-1.5">
                {ticket.authorizers.map((a) => (
                  <p key={a.id} className="text-sm">
                    {a.name} {a.designation && <span className="text-gray-400">· {a.designation}</span>}
                  </p>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Totals */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
          <div className="bg-white border border-gray-200 rounded-2xl p-4">
            <p className="text-xs text-gray-400">Total mileage</p>
            <p className="text-lg font-semibold">{totalKm.toLocaleString("en-KE")} km</p>
          </div>
          <div className="bg-white border border-gray-200 rounded-2xl p-4">
            <p className="text-xs text-gray-400">Total fuel drawn</p>
            <p className="text-lg font-semibold">{formatLiters(totalFuel)}</p>
          </div>
          <div className="bg-white border border-gray-200 rounded-2xl p-4">
            <p className="text-xs text-gray-400">Total oil drawn</p>
            <p className="text-lg font-semibold">{formatLiters(totalOil)}</p>
          </div>
          <div className="bg-white border border-gray-200 rounded-2xl p-4">
            <p className="text-xs text-gray-400">Journeys logged</p>
            <p className="text-lg font-semibold">
              {ticket.entries.length}
              {unconfirmedCount > 0 && <span className="text-xs text-amber-600 font-normal"> ({unconfirmedCount} unconfirmed)</span>}
            </p>
          </div>
        </div>

        {/* Journey entries table */}
        <p className="text-sm font-semibold text-gray-700 mb-2">Journey log</p>
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden mb-4">
          {ticket.entries.length === 0 ? (
            <p className="text-sm text-gray-400 p-4">No journeys logged yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-gray-400 border-b border-gray-100 whitespace-nowrap">
                    <th className="px-3 py-2 font-medium">Date</th>
                    <th className="px-3 py-2 font-medium">Driver</th>
                    <th className="px-3 py-2 font-medium">Route</th>
                    <th className="px-3 py-2 font-medium">Out</th>
                    <th className="px-3 py-2 font-medium">In</th>
                    <th className="px-3 py-2 font-medium text-right">Speedo</th>
                    <th className="px-3 py-2 font-medium text-right">Km</th>
                    <th className="px-3 py-2 font-medium">Cost centre</th>
                    <th className="px-3 py-2 font-medium"></th>
                  </tr>
                </thead>
                <tbody>
                  {ticket.entries.map((e) => (
                    <tr key={e.id} className="border-b border-gray-50 last:border-0 whitespace-nowrap">
                      <td className="px-3 py-2">{fmtDate(e.date)}</td>
                      <td className="px-3 py-2">{e.driver?.name ?? "—"}</td>
                      <td className="px-3 py-2 whitespace-normal min-w-[10rem]">{e.journeyDetails}</td>
                      <td className="px-3 py-2">{e.timeOut ?? "—"}</td>
                      <td className="px-3 py-2">{e.timeIn ?? "—"}</td>
                      <td className="px-3 py-2 text-right">{e.speedoReadingEnd.toLocaleString("en-KE")}</td>
                      <td className="px-3 py-2 text-right font-medium">{e.kilometresOfJourney.toLocaleString("en-KE")}</td>
                      <td className="px-3 py-2">{e.costCentre ?? "—"}</td>
                      <td className="px-3 py-2">
                        {canManage ? (
                          <ETicketEntryConfirmButton eTicketId={ticket.id} entryId={e.id} confirmed={e.confirmed} />
                        ) : e.confirmed ? (
                          <span className="text-xs text-emerald-600">✓ Confirmed</span>
                        ) : (
                          <span className="text-xs text-amber-600">Pending</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {ticket.status === "open" ? (
          <NewETicketEntryForm eTicketId={ticket.id} ticketDrivers={ticketDrivers} lastKnownReading={lastKnownReading} />
        ) : (
          <p className="text-sm text-gray-400">This ticket is closed -- no more journeys can be logged against it.</p>
        )}
      </main>
    </div>
  );
}
