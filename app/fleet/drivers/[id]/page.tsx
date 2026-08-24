import { getServerSession } from "next-auth";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";
import FleetDeleteButton from "@/components/FleetDeleteButton";
import { formatKES, formatLiters } from "@/lib/fleetMonth";

const statusStyle: Record<string, string> = {
  active: "bg-emerald-50 text-emerald-600",
  inactive: "bg-gray-100 text-gray-500",
  suspended: "bg-red-50 text-red-600",
};

export default async function DriverDetailPage({ params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");
  const userId = (session.user as any).id as string;

  const [driver, me] = await Promise.all([
    prisma.driver.findUnique({
      where: { id: params.id },
      include: {
        vehicles: true,
        fuelLogs: { orderBy: { date: "desc" }, take: 20, include: { vehicle: true } },
      },
    }),
    prisma.user.findUnique({ where: { id: userId }, select: { isAdmin: true } }),
  ]);
  if (!driver) notFound();

  const totalLiters = driver.fuelLogs.reduce((s, f) => s + f.liters, 0);
  const totalCost = driver.fuelLogs.reduce((s, f) => s + f.totalCost, 0);

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 max-w-2xl">
        <Link href="/fleet/drivers" className="text-xs text-gray-400 hover:text-gray-600">
          ← All drivers
        </Link>

        <div className="bg-white border border-gray-200 rounded-2xl p-5 mt-2 mb-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg font-semibold">{driver.name}</h1>
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${statusStyle[driver.status] ?? statusStyle.inactive}`}>
                  {driver.status}
                </span>
              </div>
              <p className="text-sm text-gray-500">
                {driver.licenseNumber} {driver.licenseClass ? `· ${driver.licenseClass}` : ""}
              </p>
            </div>
            <div className="flex gap-2 shrink-0">
              <Link
                href={`/fleet/drivers/${driver.id}/edit`}
                className="text-xs text-[#3B2E8C] border border-[#3B2E8C]/30 rounded-md px-3 py-1.5 hover:bg-[#3B2E8C]/5"
              >
                Edit
              </Link>
              {me?.isAdmin && (
                <FleetDeleteButton
                  apiPath={`/api/fleet/drivers/${driver.id}`}
                  redirectTo="/fleet/drivers"
                  confirmMessage={`Delete ${driver.name}? This can't be undone.`}
                />
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 text-sm">
            <div>
              <p className="text-xs text-gray-400">Phone</p>
              <p className="font-medium">{driver.phone ?? "—"}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400">Email</p>
              <p className="font-medium truncate">{driver.email ?? "—"}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400">License expiry</p>
              <p className="font-medium">
                {driver.licenseExpiry
                  ? driver.licenseExpiry.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
                  : "—"}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-400">Hire date</p>
              <p className="font-medium">
                {driver.hireDate
                  ? driver.hireDate.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
                  : "—"}
              </p>
            </div>
          </div>

          {driver.address && <p className="text-sm text-gray-600 mt-4 border-t border-gray-100 pt-3">{driver.address}</p>}
          {driver.notes && <p className="text-sm text-gray-600 mt-2">{driver.notes}</p>}
        </div>

        <div className="mb-4">
          <h2 className="text-sm font-semibold text-gray-700 mb-2">Assigned vehicles</h2>
          {driver.vehicles.length === 0 ? (
            <p className="text-sm text-gray-400">No vehicles assigned.</p>
          ) : (
            <div className="flex flex-col gap-2">
              {driver.vehicles.map((v) => (
                <Link
                  key={v.id}
                  href={`/fleet/vehicles/${v.id}`}
                  className="bg-white border border-gray-200 rounded-2xl p-3 flex items-center justify-between hover:shadow-sm transition-shadow"
                >
                  <span className="text-sm font-medium">{v.regNumber}</span>
                  <span className="text-xs text-gray-400">
                    {v.make} {v.model}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="bg-white border border-gray-200 rounded-2xl p-4">
            <p className="text-xs text-gray-400">Recent fuel cost</p>
            <p className="text-lg font-semibold">{formatKES(totalCost)}</p>
          </div>
          <div className="bg-white border border-gray-200 rounded-2xl p-4">
            <p className="text-xs text-gray-400">Recent liters</p>
            <p className="text-lg font-semibold">{formatLiters(totalLiters)}</p>
          </div>
        </div>

        <h2 className="text-sm font-semibold text-gray-700 mb-2">Recent fill-ups logged</h2>
        <div className="flex flex-col gap-2">
          {driver.fuelLogs.length === 0 && <p className="text-sm text-gray-400">No fuel logged against this driver yet.</p>}
          {driver.fuelLogs.map((f) => (
            <div key={f.id} className="bg-white border border-gray-200 rounded-2xl p-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium">
                  {f.date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} · {f.vehicle.regNumber}
                </p>
                <p className="text-xs text-gray-400">{formatLiters(f.liters)}</p>
              </div>
              <p className="text-sm font-semibold shrink-0">{formatKES(f.totalCost)}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
