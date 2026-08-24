import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";
import { TruckIcon } from "@/components/icons";

const statusStyle: Record<string, string> = {
  active: "bg-emerald-50 text-emerald-600",
  maintenance: "bg-amber-50 text-amber-600",
  inactive: "bg-gray-100 text-gray-500",
};

export default async function VehiclesPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");

  const vehicles = await prisma.vehicle.findMany({
    orderBy: { regNumber: "asc" },
    include: { assignedDriver: true },
  });

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 max-w-2xl">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-lg font-semibold">Vehicles</h1>
            <p className="text-xs text-gray-400">{vehicles.length} vehicle{vehicles.length === 1 ? "" : "s"} in the fleet</p>
          </div>
          <Link
            href="/fleet/vehicles/new"
            className="bg-gradient-to-br from-[#3B2E8C] to-[#F2941D] text-white rounded-full px-4 py-2 text-sm font-semibold hover:opacity-90 transition-opacity shrink-0"
          >
            Register vehicle
          </Link>
        </div>

        <div className="flex flex-col gap-2">
          {vehicles.length === 0 && (
            <p className="text-sm text-gray-400">No vehicles registered yet.</p>
          )}
          {vehicles.map((v) => (
            <Link
              key={v.id}
              href={`/fleet/vehicles/${v.id}`}
              className="bg-white border border-gray-200 rounded-2xl p-4 flex items-center gap-3 hover:shadow-sm transition-shadow"
            >
              <span className="w-10 h-10 rounded-xl bg-[#3B2E8C]/10 text-[#3B2E8C] flex items-center justify-center shrink-0">
                <TruckIcon size={20} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-semibold">{v.regNumber}</p>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${statusStyle[v.status] ?? statusStyle.inactive}`}>
                    {v.status}
                  </span>
                </div>
                <p className="text-xs text-gray-400 truncate">
                  {v.make} {v.model} {v.year ? `· ${v.year}` : ""} {v.type ? `· ${v.type}` : ""}
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-xs text-gray-500">{v.assignedDriver ? v.assignedDriver.name : "Unassigned"}</p>
                <p className="text-xs text-gray-400">{v.odometer.toLocaleString("en-KE")} km</p>
              </div>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}
