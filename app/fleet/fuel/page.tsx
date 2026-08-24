import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";
import { resolveMonth, recentMonths, formatKES, formatLiters } from "@/lib/fleetMonth";

export default async function FuelPage({
  searchParams,
}: {
  searchParams: { month?: string; vehicleId?: string };
}) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");

  const month = resolveMonth(searchParams.month);
  const months = recentMonths(6, month);
  const vehicleId = searchParams.vehicleId;

  const [logs, vehicles] = await Promise.all([
    prisma.fuelLog.findMany({
      where: {
        date: { gte: month.start, lt: month.end },
        ...(vehicleId ? { vehicleId } : {}),
      },
      orderBy: { date: "desc" },
      include: { vehicle: true, driver: true, recordedBy: true },
    }),
    prisma.vehicle.findMany({ orderBy: { regNumber: "asc" }, select: { id: true, regNumber: true } }),
  ]);

  const totalLiters = logs.reduce((s, f) => s + f.liters, 0);
  const totalCost = logs.reduce((s, f) => s + f.totalCost, 0);

  function monthHref(m: string) {
    const params = new URLSearchParams();
    params.set("month", m);
    if (vehicleId) params.set("vehicleId", vehicleId);
    return `/fleet/fuel?${params.toString()}`;
  }

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 max-w-2xl">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-lg font-semibold">Fuel management</h1>
            <p className="text-xs text-gray-400">{month.label}</p>
          </div>
          <Link
            href={`/fleet/fuel/new${vehicleId ? `?vehicleId=${vehicleId}` : ""}`}
            className="bg-gradient-to-br from-[#3B2E8C] to-[#F2941D] text-white rounded-full px-4 py-2 text-sm font-semibold hover:opacity-90 transition-opacity shrink-0"
          >
            Log fill-up
          </Link>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap mb-3">
          {months.map((m) => (
            <Link
              key={m.key}
              href={monthHref(m.key)}
              className={`text-xs px-3 py-1 rounded-full transition-colors ${
                m.key === month.key ? "bg-accent text-white" : "bg-gray-50 text-gray-600 hover:bg-gray-100"
              }`}
            >
              {m.start.toLocaleDateString("en-GB", { month: "short", year: "2-digit" })}
            </Link>
          ))}
        </div>

        {vehicles.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap mb-4">
            <Link
              href={`/fleet/fuel?month=${month.key}`}
              className={`text-xs px-3 py-1 rounded-full transition-colors ${
                !vehicleId ? "bg-gray-800 text-white" : "bg-gray-50 text-gray-600 hover:bg-gray-100"
              }`}
            >
              All vehicles
            </Link>
            {vehicles.map((v) => (
              <Link
                key={v.id}
                href={`/fleet/fuel?month=${month.key}&vehicleId=${v.id}`}
                className={`text-xs px-3 py-1 rounded-full transition-colors ${
                  vehicleId === v.id ? "bg-gray-800 text-white" : "bg-gray-50 text-gray-600 hover:bg-gray-100"
                }`}
              >
                {v.regNumber}
              </Link>
            ))}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="bg-white border border-gray-200 rounded-2xl p-4">
            <p className="text-xs text-gray-400">Total spend</p>
            <p className="text-lg font-semibold">{formatKES(totalCost)}</p>
          </div>
          <div className="bg-white border border-gray-200 rounded-2xl p-4">
            <p className="text-xs text-gray-400">Total liters</p>
            <p className="text-lg font-semibold">{formatLiters(totalLiters)}</p>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          {logs.length === 0 && <p className="text-sm text-gray-400">No fuel logged for this period.</p>}
          {logs.map((f) => (
            <Link
              key={f.id}
              href={`/fleet/vehicles/${f.vehicleId}`}
              className="bg-white border border-gray-200 rounded-2xl p-3 flex items-center justify-between gap-3 hover:shadow-sm transition-shadow"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium">
                  {f.vehicle.regNumber} · {f.date.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                </p>
                <p className="text-xs text-gray-400">
                  {formatLiters(f.liters)} @ KES {f.pricePerLiter.toLocaleString("en-KE")}/L
                  {f.driver ? ` · ${f.driver.name}` : ""}
                  {f.station ? ` · ${f.station}` : ""} · logged by {f.recordedBy.name}
                </p>
              </div>
              <p className="text-sm font-semibold shrink-0">{formatKES(f.totalCost)}</p>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}
