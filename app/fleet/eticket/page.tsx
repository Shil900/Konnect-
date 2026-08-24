import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";
import { requireFleetManager } from "@/lib/requireFleetManager";
import { DocumentIcon } from "@/components/icons";

const statusStyle: Record<string, string> = {
  open: "bg-emerald-50 text-emerald-600",
  closed: "bg-gray-100 text-gray-500",
};

export default async function ETicketListPage({
  searchParams,
}: {
  searchParams: { status?: string };
}) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");
  const userId = (session.user as any).id as string;

  const status = searchParams.status === "closed" ? "closed" : searchParams.status === "open" ? "open" : undefined;

  const [tickets, me] = await Promise.all([
    prisma.eTicket.findMany({
      where: status ? { status } : {},
      orderBy: { openedAt: "desc" },
      include: { vehicle: true, entries: { select: { kilometresOfJourney: true, confirmed: true } } },
    }),
    prisma.user.findUnique({ where: { id: userId }, select: { isAdmin: true, fleetManagerProfile: true } }),
  ]);
  const canOpen = Boolean(me?.isAdmin || me?.fleetManagerProfile?.status === "active");

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 max-w-2xl">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-lg font-semibold">E-Tickets</h1>
            <p className="text-xs text-gray-400">Digital Transport Daily Work Tickets</p>
          </div>
          {canOpen && (
            <Link
              href="/fleet/eticket/new"
              className="bg-gradient-to-br from-[#3B2E8C] to-[#F2941D] text-white rounded-full px-4 py-2 text-sm font-semibold hover:opacity-90 transition-opacity shrink-0"
            >
              Open ticket
            </Link>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap mb-4">
          {[
            { key: undefined, label: "All" },
            { key: "open", label: "Open" },
            { key: "closed", label: "Closed" },
          ].map((f) => (
            <Link
              key={f.label}
              href={f.key ? `/fleet/eticket?status=${f.key}` : "/fleet/eticket"}
              className={`text-xs px-3 py-1 rounded-full transition-colors ${
                status === f.key ? "bg-accent text-white" : "bg-gray-50 text-gray-600 hover:bg-gray-100"
              }`}
            >
              {f.label}
            </Link>
          ))}
        </div>

        <div className="flex flex-col gap-2">
          {tickets.length === 0 && <p className="text-sm text-gray-400">No E-Tickets yet.</p>}
          {tickets.map((t) => {
            const totalKm = t.entries.reduce((s, e) => s + e.kilometresOfJourney, 0);
            const unconfirmed = t.entries.filter((e) => !e.confirmed).length;
            return (
              <Link
                key={t.id}
                href={`/fleet/eticket/${t.id}`}
                className="bg-white border border-gray-200 rounded-2xl p-4 flex items-center gap-3 hover:shadow-sm transition-shadow"
              >
                <span className="w-10 h-10 rounded-xl bg-[#3B2E8C]/10 text-[#3B2E8C] flex items-center justify-center shrink-0">
                  <DocumentIcon size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-semibold">{t.serialNo}</p>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${statusStyle[t.status]}`}>{t.status}</span>
                    {unconfirmed > 0 && (
                      <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-amber-50 text-amber-600">
                        {unconfirmed} unconfirmed
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-400 truncate">
                    {t.vehicle.regNumber} · {t.department} · opened {t.openedAt.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                  </p>
                </div>
                <p className="text-xs text-gray-400 shrink-0">{totalKm.toLocaleString("en-KE")} km</p>
              </Link>
            );
          })}
        </div>
      </main>
    </div>
  );
}
