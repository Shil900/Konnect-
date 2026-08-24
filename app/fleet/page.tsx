import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";
import { TruckIcon, ProfileIcon, GearIcon, FuelIcon, DocumentIcon, NewsIcon } from "@/components/icons";
import { resolveMonth, recentMonths, formatKES, formatLiters } from "@/lib/fleetMonth";

// The fleet dashboard is a pure read model -- every figure here is
// derived live from FuelLog rows (plus the Vehicle/Driver/Manager
// directories) for the selected calendar month, nothing is stored
// pre-aggregated. That's what makes "displayed in the dashboard at the
// end of the month" true for any month you pick, not just whichever one
// happened to be current when a cron job last ran.
export default async function FleetDashboardPage({
  searchParams,
}: {
  searchParams: { month?: string };
}) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");

  const month = resolveMonth(searchParams.month);
  const months = recentMonths(6, month);

  const [vehicles, drivers, managers, monthLogs] = await Promise.all([
    prisma.vehicle.findMany({ include: { assignedDriver: true } }),
    prisma.driver.findMany(),
    prisma.manager.findMany(),
    prisma.fuelLog.findMany({
      where: { date: { gte: month.start, lt: month.end } },
      include: { vehicle: true, driver: true },
    }),
  ]);

  // ---- Fleet-wide totals for the selected month --------------------
  const totalLiters = monthLogs.reduce((s, f) => s + f.liters, 0);
  const totalCost = monthLogs.reduce((s, f) => s + f.totalCost, 0);
  const avgPricePerLiter = totalLiters > 0 ? totalCost / totalLiters : 0;
  const fillUpCount = monthLogs.length;

  const activeVehicles = vehicles.filter((v) => v.status === "active").length;
  const maintenanceVehicles = vehicles.filter((v) => v.status === "maintenance").length;
  const activeDrivers = drivers.filter((d) => d.status === "active").length;
  const activeManagers = managers.filter((m) => m.status === "active").length;

  // ---- Per-vehicle breakdown for the month --------------------------
  const byVehicle = new Map<
    string,
    { regNumber: string; liters: number; cost: number; fillUps: number; odoReadings: number[] }
  >();
  for (const log of monthLogs) {
    const entry = byVehicle.get(log.vehicleId) ?? {
      regNumber: log.vehicle.regNumber,
      liters: 0,
      cost: 0,
      fillUps: 0,
      odoReadings: [],
    };
    entry.liters += log.liters;
    entry.cost += log.totalCost;
    entry.fillUps += 1;
    if (log.odometerReading) entry.odoReadings.push(log.odometerReading);
    byVehicle.set(log.vehicleId, entry);
  }
  const vehicleRows = Array.from(byVehicle.entries())
    .map(([vehicleId, v]) => {
      const distance = v.odoReadings.length >= 2 ? Math.max(...v.odoReadings) - Math.min(...v.odoReadings) : null;
      const efficiency = distance && distance > 0 && v.liters > 0 ? distance / v.liters : null;
      return { vehicleId, ...v, distance, efficiency };
    })
    .sort((a, b) => b.cost - a.cost);

  // ---- Per-driver breakdown for the month ----------------------------
  const byDriver = new Map<string, { name: string; liters: number; cost: number; fillUps: number }>();
  for (const log of monthLogs) {
    if (!log.driverId || !log.driver) continue;
    const entry = byDriver.get(log.driverId) ?? { name: log.driver.name, liters: 0, cost: 0, fillUps: 0 };
    entry.liters += log.liters;
    entry.cost += log.totalCost;
    entry.fillUps += 1;
    byDriver.set(log.driverId, entry);
  }
  const driverRows = Array.from(byDriver.values()).sort((a, b) => b.cost - a.cost);

  // ---- License expiry alerts -----------------------------------------
  const now = new Date();
  const soon = new Date();
  soon.setDate(soon.getDate() + 30);
  const expiringLicenses = drivers.filter((d) => d.licenseExpiry && d.licenseExpiry >= now && d.licenseExpiry <= soon);

  function monthHref(m: string) {
    return `/fleet?month=${m}`;
  }

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 max-w-2xl">
        <div className="flex items-center justify-between mb-1">
          <div>
            <h1 className="text-lg font-semibold">Fleet dashboard</h1>
            <p className="text-xs text-gray-400">{month.label}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap mb-4 mt-3">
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

        {/* Quick links */}
        <div className="grid grid-cols-3 gap-2 mb-4">
          <Link href="/fleet/vehicles" className="bg-white border border-gray-200 rounded-2xl p-3 flex flex-col items-center gap-1.5 hover:shadow-sm transition-shadow">
            <TruckIcon size={18} className="text-[#3B2E8C]" />
            <span className="text-xs font-medium">Vehicles</span>
          </Link>
          <Link href="/fleet/drivers" className="bg-white border border-gray-200 rounded-2xl p-3 flex flex-col items-center gap-1.5 hover:shadow-sm transition-shadow">
            <ProfileIcon size={18} className="text-[#F2941D]" />
            <span className="text-xs font-medium">Drivers</span>
          </Link>
          <Link href="/fleet/managers" className="bg-white border border-gray-200 rounded-2xl p-3 flex flex-col items-center gap-1.5 hover:shadow-sm transition-shadow">
            <GearIcon size={18} className="text-emerald-600" />
            <span className="text-xs font-medium">Management</span>
          </Link>
          <Link href="/fleet/fuel" className="bg-white border border-gray-200 rounded-2xl p-3 flex flex-col items-center gap-1.5 hover:shadow-sm transition-shadow">
            <FuelIcon size={18} className="text-red-500" />
            <span className="text-xs font-medium">Fuel</span>
          </Link>
          <Link href="/fleet/eticket" className="bg-white border border-gray-200 rounded-2xl p-3 flex flex-col items-center gap-1.5 hover:shadow-sm transition-shadow">
            <DocumentIcon size={18} className="text-[#3B2E8C]" />
            <span className="text-xs font-medium">E-Tickets</span>
          </Link>
          <Link href="/fleet/reports" className="bg-white border border-gray-200 rounded-2xl p-3 flex flex-col items-center gap-1.5 hover:shadow-sm transition-shadow">
            <NewsIcon size={18} className="text-gray-600" />
            <span className="text-xs font-medium">Reports</span>
          </Link>
        </div>

        {/* Month-end totals */}
        <h2 className="text-sm font-semibold text-gray-700 mb-2">{month.label} totals</h2>
        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="bg-white border border-gray-200 rounded-2xl p-4">
            <p className="text-xs text-gray-400">Total fuel spend</p>
            <p className="text-xl font-semibold">{formatKES(totalCost)}</p>
          </div>
          <div className="bg-white border border-gray-200 rounded-2xl p-4">
            <p className="text-xs text-gray-400">Total liters</p>
            <p className="text-xl font-semibold">{formatLiters(totalLiters)}</p>
          </div>
          <div className="bg-white border border-gray-200 rounded-2xl p-4">
            <p className="text-xs text-gray-400">Avg. price / liter</p>
            <p className="text-xl font-semibold">{avgPricePerLiter ? `KES ${avgPricePerLiter.toFixed(1)}` : "—"}</p>
          </div>
          <div className="bg-white border border-gray-200 rounded-2xl p-4">
            <p className="text-xs text-gray-400">Fill-ups logged</p>
            <p className="text-xl font-semibold">{fillUpCount}</p>
          </div>
        </div>

        {/* Fleet composition */}
        <h2 className="text-sm font-semibold text-gray-700 mb-2">Fleet at a glance</h2>
        <div className="grid grid-cols-4 gap-2 mb-4">
          <div className="bg-white border border-gray-200 rounded-2xl p-3 text-center">
            <p className="text-lg font-semibold">{activeVehicles}</p>
            <p className="text-xs text-gray-400">Active vehicles</p>
          </div>
          <div className="bg-white border border-gray-200 rounded-2xl p-3 text-center">
            <p className="text-lg font-semibold">{maintenanceVehicles}</p>
            <p className="text-xs text-gray-400">In maintenance</p>
          </div>
          <div className="bg-white border border-gray-200 rounded-2xl p-3 text-center">
            <p className="text-lg font-semibold">{activeDrivers}</p>
            <p className="text-xs text-gray-400">Active drivers</p>
          </div>
          <div className="bg-white border border-gray-200 rounded-2xl p-3 text-center">
            <p className="text-lg font-semibold">{activeManagers}</p>
            <p className="text-xs text-gray-400">Managers</p>
          </div>
        </div>

        {expiringLicenses.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 mb-4">
            <p className="text-sm font-semibold text-amber-800 mb-2">
              ⚠ {expiringLicenses.length} driver license{expiringLicenses.length === 1 ? "" : "s"} expiring within 30 days
            </p>
            <div className="flex flex-col gap-1">
              {expiringLicenses.map((d) => (
                <Link key={d.id} href={`/fleet/drivers/${d.id}`} className="text-xs text-amber-700 hover:underline">
                  {d.name} · expires {d.licenseExpiry!.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Per-vehicle cost & efficiency */}
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-sm font-semibold text-gray-700">Cost by vehicle</h2>
          <Link href={`/fleet/fuel?month=${month.key}`} className="text-xs text-[#3B2E8C] hover:underline">
            View all fuel logs
          </Link>
        </div>
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden mb-4">
          {vehicleRows.length === 0 ? (
            <p className="text-sm text-gray-400 p-4">No fuel logged this month.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-gray-400 border-b border-gray-100">
                  <th className="px-4 py-2 font-medium">Vehicle</th>
                  <th className="px-4 py-2 font-medium text-right">Fill-ups</th>
                  <th className="px-4 py-2 font-medium text-right">Liters</th>
                  <th className="px-4 py-2 font-medium text-right">Cost</th>
                  <th className="px-4 py-2 font-medium text-right">km/L</th>
                </tr>
              </thead>
              <tbody>
                {vehicleRows.map((v) => (
                  <tr key={v.vehicleId} className="border-b border-gray-50 last:border-0">
                    <td className="px-4 py-2">
                      <Link href={`/fleet/vehicles/${v.vehicleId}`} className="font-medium hover:underline">
                        {v.regNumber}
                      </Link>
                    </td>
                    <td className="px-4 py-2 text-right text-gray-500">{v.fillUps}</td>
                    <td className="px-4 py-2 text-right text-gray-500">{v.liters.toFixed(1)}</td>
                    <td className="px-4 py-2 text-right font-medium">{formatKES(v.cost)}</td>
                    <td className="px-4 py-2 text-right text-gray-500">{v.efficiency ? v.efficiency.toFixed(1) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Per-driver breakdown */}
        {driverRows.length > 0 && (
          <>
            <h2 className="text-sm font-semibold text-gray-700 mb-2">Fuel by driver</h2>
            <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden mb-4">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-gray-400 border-b border-gray-100">
                    <th className="px-4 py-2 font-medium">Driver</th>
                    <th className="px-4 py-2 font-medium text-right">Fill-ups</th>
                    <th className="px-4 py-2 font-medium text-right">Liters</th>
                    <th className="px-4 py-2 font-medium text-right">Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {driverRows.map((d) => (
                    <tr key={d.name} className="border-b border-gray-50 last:border-0">
                      <td className="px-4 py-2 font-medium">{d.name}</td>
                      <td className="px-4 py-2 text-right text-gray-500">{d.fillUps}</td>
                      <td className="px-4 py-2 text-right text-gray-500">{d.liters.toFixed(1)}</td>
                      <td className="px-4 py-2 text-right font-medium">{formatKES(d.cost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
