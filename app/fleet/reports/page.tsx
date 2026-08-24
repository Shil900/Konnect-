import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";
import { resolveMonth, recentMonths } from "@/lib/fleetMonth";

// Paper form's final process step: "Populates Region's monthly report."
// These are the five reports the process flow calls for, all derived
// live from ETicketEntry rows (plus the Vehicle directory for the
// service/utilisation ones) for the selected month.
function parseTimeToMinutes(t: string) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function drivingMinutes(timeOut: string, timeIn: string) {
  const out = parseTimeToMinutes(timeOut);
  const inn = parseTimeToMinutes(timeIn);
  return inn >= out ? inn - out : inn + 24 * 60 - out; // handles a shift crossing midnight
}

export default async function FleetReportsPage({
  searchParams,
}: {
  searchParams: { month?: string };
}) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");

  const month = resolveMonth(searchParams.month);
  const months = recentMonths(6, month);

  const [entries, vehicles] = await Promise.all([
    prisma.eTicketEntry.findMany({
      where: { date: { gte: month.start, lt: month.end } },
      include: { driver: true, eTicket: { include: { vehicle: true } } },
    }),
    prisma.vehicle.findMany({ orderBy: { regNumber: "asc" } }),
  ]);

  // 1. Total monthly mileage per cost centre
  const byCostCentre = new Map<string, number>();
  for (const e of entries) {
    const key = e.costCentre || "Unassigned";
    byCostCentre.set(key, (byCostCentre.get(key) ?? 0) + e.kilometresOfJourney);
  }
  const costCentreRows = Array.from(byCostCentre.entries()).sort((a, b) => b[1] - a[1]);

  // 2. Total monthly mileage per vehicle
  const byVehicle = new Map<string, { regNumber: string; km: number }>();
  for (const e of entries) {
    const v = e.eTicket.vehicle;
    const row = byVehicle.get(v.id) ?? { regNumber: v.regNumber, km: 0 };
    row.km += e.kilometresOfJourney;
    byVehicle.set(v.id, row);
  }
  const vehicleRows = Array.from(byVehicle.entries()).sort((a, b) => b[1].km - a[1].km);

  // 3. Total driving hours per driver
  const byDriver = new Map<string, { name: string; minutes: number; trips: number }>();
  for (const e of entries) {
    if (!e.driverId || !e.driver || !e.timeOut || !e.timeIn) continue;
    const row = byDriver.get(e.driverId) ?? { name: e.driver.name, minutes: 0, trips: 0 };
    row.minutes += drivingMinutes(e.timeOut, e.timeIn);
    row.trips += 1;
    byDriver.set(e.driverId, row);
  }
  const driverRows = Array.from(byDriver.values()).sort((a, b) => b.minutes - a.minutes);

  // 4. Km to next service, per vehicle
  const serviceRows = vehicles
    .filter((v) => v.nextServiceOdometer != null)
    .map((v) => ({ regNumber: v.regNumber, remaining: v.nextServiceOdometer! - v.odometer }))
    .sort((a, b) => a.remaining - b.remaining);

  // 5. Fleet utilisation -- share of active vehicles with at least one
  // journey logged this month.
  const activeVehicles = vehicles.filter((v) => v.status === "active");
  const usedVehicleIds = new Set(entries.map((e) => e.eTicket.vehicleId));
  const utilisedActive = activeVehicles.filter((v) => usedVehicleIds.has(v.id)).length;
  const utilisationPct = activeVehicles.length > 0 ? Math.round((utilisedActive / activeVehicles.length) * 100) : 0;

  function monthHref(m: string) {
    return `/fleet/reports?month=${m}`;
  }

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 max-w-2xl">
        <div className="flex items-center justify-between mb-1">
          <div>
            <h1 className="text-lg font-semibold">Fleet reports</h1>
            <p className="text-xs text-gray-400">{month.label}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap mb-5 mt-3">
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

        {/* 5. Fleet utilisation */}
        <div className="bg-white border border-gray-200 rounded-2xl p-4 mb-4">
          <p className="text-xs text-gray-400">Fleet utilisation</p>
          <p className="text-xl font-semibold">{utilisationPct}%</p>
          <p className="text-xs text-gray-400">
            {utilisedActive} of {activeVehicles.length} active vehicles logged a journey this month
          </p>
        </div>

        {/* 1. Mileage per cost centre */}
        <h2 className="text-sm font-semibold text-gray-700 mb-2">Total monthly mileage per cost centre</h2>
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden mb-4">
          {costCentreRows.length === 0 ? (
            <p className="text-sm text-gray-400 p-4">No journeys logged this month.</p>
          ) : (
            <table className="w-full text-sm">
              <tbody>
                {costCentreRows.map(([cc, km]) => (
                  <tr key={cc} className="border-b border-gray-50 last:border-0">
                    <td className="px-4 py-2">{cc}</td>
                    <td className="px-4 py-2 text-right font-medium">{km.toLocaleString("en-KE")} km</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* 2. Mileage per vehicle */}
        <h2 className="text-sm font-semibold text-gray-700 mb-2">Total monthly mileage per vehicle</h2>
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden mb-4">
          {vehicleRows.length === 0 ? (
            <p className="text-sm text-gray-400 p-4">No journeys logged this month.</p>
          ) : (
            <table className="w-full text-sm">
              <tbody>
                {vehicleRows.map(([vehicleId, v]) => (
                  <tr key={vehicleId} className="border-b border-gray-50 last:border-0">
                    <td className="px-4 py-2">
                      <Link href={`/fleet/vehicles/${vehicleId}`} className="hover:underline">
                        {v.regNumber}
                      </Link>
                    </td>
                    <td className="px-4 py-2 text-right font-medium">{v.km.toLocaleString("en-KE")} km</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* 3. Driving hours per driver */}
        <h2 className="text-sm font-semibold text-gray-700 mb-2">Total driving hours per driver</h2>
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden mb-4">
          {driverRows.length === 0 ? (
            <p className="text-sm text-gray-400 p-4">No journeys with recorded time out/in this month.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-gray-400 border-b border-gray-100">
                  <th className="px-4 py-2 font-medium">Driver</th>
                  <th className="px-4 py-2 font-medium text-right">Trips</th>
                  <th className="px-4 py-2 font-medium text-right">Hours</th>
                </tr>
              </thead>
              <tbody>
                {driverRows.map((d) => (
                  <tr key={d.name} className="border-b border-gray-50 last:border-0">
                    <td className="px-4 py-2">{d.name}</td>
                    <td className="px-4 py-2 text-right text-gray-500">{d.trips}</td>
                    <td className="px-4 py-2 text-right font-medium">{(d.minutes / 60).toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* 4. Km to next service */}
        <h2 className="text-sm font-semibold text-gray-700 mb-2">Km to next service</h2>
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden mb-4">
          {serviceRows.length === 0 ? (
            <p className="text-sm text-gray-400 p-4">
              No vehicles have a next-service reading set yet -- add one from a vehicle's edit page.
            </p>
          ) : (
            <table className="w-full text-sm">
              <tbody>
                {serviceRows.map((v) => (
                  <tr key={v.regNumber} className="border-b border-gray-50 last:border-0">
                    <td className="px-4 py-2">{v.regNumber}</td>
                    <td className={`px-4 py-2 text-right font-medium ${v.remaining <= 0 ? "text-red-600" : v.remaining <= 1000 ? "text-amber-600" : ""}`}>
                      {v.remaining <= 0 ? "Service due" : `${v.remaining.toLocaleString("en-KE")} km`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </main>
    </div>
  );
}
