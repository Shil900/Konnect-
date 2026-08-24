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
  maintenance: "bg-amber-50 text-amber-600",
  inactive: "bg-gray-100 text-gray-500",
};

export default async function VehicleDetailPage({ params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");
  const userId = (session.user as any).id as string;

  const [vehicle, me] = await Promise.all([
    prisma.vehicle.findUnique({
      where: { id: params.id },
      include: {
        assignedDriver: true,
        createdBy: true,
        fuelLogs: { orderBy: { date: "desc" }, include: { driver: true, recordedBy: true } },
      },
    }),
    prisma.user.findUnique({ where: { id: userId }, select: { isAdmin: true } }),
  ]);
  if (!vehicle) notFound();

  const totalLiters = vehicle.fuelLogs.reduce((s, f) => s + f.liters, 0);
  const totalCost = vehicle.fuelLogs.reduce((s, f) => s + f.totalCost, 0);

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 max-w-2xl">
        <Link href="/fleet/vehicles" className="text-xs text-gray-400 hover:text-gray-600">
          ← All vehicles
        </Link>

        <div className="bg-white border border-gray-200 rounded-2xl p-5 mt-2 mb-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg font-semibold">{vehicle.regNumber}</h1>
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${statusStyle[vehicle.status] ?? statusStyle.inactive}`}>
                  {vehicle.status}
                </span>
              </div>
              <p className="text-sm text-gray-500">
                {vehicle.make} {vehicle.model} {vehicle.year ? `· ${vehicle.year}` : ""}
              </p>
            </div>
            <div className="flex gap-2 shrink-0">
              <Link
                href={`/fleet/vehicles/${vehicle.id}/edit`}
                className="text-xs text-[#3B2E8C] border border-[#3B2E8C]/30 rounded-md px-3 py-1.5 hover:bg-[#3B2E8C]/5"
              >
                Edit
              </Link>
              {me?.isAdmin && (
                <FleetDeleteButton
                  apiPath={`/api/fleet/vehicles/${vehicle.id}`}
                  redirectTo="/fleet/vehicles"
                  confirmMessage={`Delete ${vehicle.regNumber}? Its fuel history will be deleted too. This can't be undone.`}
                />
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 text-sm">
            <div>
              <p className="text-xs text-gray-400">Type</p>
              <p className="font-medium">{vehicle.type ?? "—"}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400">Capacity</p>
              <p className="font-medium">{vehicle.capacityTons ? `${vehicle.capacityTons} t` : "—"}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400">Odometer</p>
              <p className="font-medium">{vehicle.odometer.toLocaleString("en-KE")} km</p>
            </div>
            <div>
              <p className="text-xs text-gray-400">Next service</p>
              <p className="font-medium">
                {vehicle.nextServiceOdometer
                  ? `${Math.max(0, vehicle.nextServiceOdometer - vehicle.odometer).toLocaleString("en-KE")} km away`
                  : "—"}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-400">Assigned driver</p>
              {vehicle.assignedDriver ? (
                <Link href={`/fleet/drivers/${vehicle.assignedDriver.id}`} className="font-medium text-[#3B2E8C] hover:underline">
                  {vehicle.assignedDriver.name}
                </Link>
              ) : (
                <p className="font-medium">Unassigned</p>
              )}
            </div>
          </div>

          {vehicle.notes && <p className="text-sm text-gray-600 mt-4 border-t border-gray-100 pt-3">{vehicle.notes}</p>}
          <p className="text-xs text-gray-400 mt-3">Registered by {vehicle.createdBy.name}</p>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="bg-white border border-gray-200 rounded-2xl p-4">
            <p className="text-xs text-gray-400">Lifetime fuel cost</p>
            <p className="text-lg font-semibold">{formatKES(totalCost)}</p>
          </div>
          <div className="bg-white border border-gray-200 rounded-2xl p-4">
            <p className="text-xs text-gray-400">Lifetime liters</p>
            <p className="text-lg font-semibold">{formatLiters(totalLiters)}</p>
          </div>
        </div>

        <div className="flex items-center justify-between mb-2">
          <h2 className="text-sm font-semibold text-gray-700">Fuel history</h2>
          <Link href={`/fleet/fuel/new?vehicleId=${vehicle.id}`} className="text-xs text-[#3B2E8C] hover:underline">
            Log fill-up
          </Link>
        </div>
        <div className="flex flex-col gap-2">
          {vehicle.fuelLogs.length === 0 && <p className="text-sm text-gray-400">No fuel logged for this vehicle yet.</p>}
          {vehicle.fuelLogs.map((f) => (
            <div key={f.id} className="bg-white border border-gray-200 rounded-2xl p-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium">
                  {f.date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                  {f.station ? ` · ${f.station}` : ""}
                </p>
                <p className="text-xs text-gray-400">
                  {formatLiters(f.liters)} @ KES {f.pricePerLiter.toLocaleString("en-KE")}/L
                  {f.driver ? ` · ${f.driver.name}` : ""}
                  {f.odometerReading ? ` · ${f.odometerReading.toLocaleString("en-KE")} km` : ""}
                </p>
              </div>
              <p className="text-sm font-semibold shrink-0">{formatKES(f.totalCost)}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
