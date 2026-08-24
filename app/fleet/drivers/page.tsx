import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";
import { ProfileIcon } from "@/components/icons";

const statusStyle: Record<string, string> = {
  active: "bg-emerald-50 text-emerald-600",
  inactive: "bg-gray-100 text-gray-500",
  suspended: "bg-red-50 text-red-600",
};

export default async function DriversPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");

  const drivers = await prisma.driver.findMany({
    orderBy: { name: "asc" },
    include: { vehicles: true },
  });

  const now = new Date();
  const soon = new Date();
  soon.setDate(soon.getDate() + 30);

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 max-w-2xl">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-lg font-semibold">Drivers</h1>
            <p className="text-xs text-gray-400">{drivers.length} driver{drivers.length === 1 ? "" : "s"} on the roster</p>
          </div>
          <Link
            href="/fleet/drivers/new"
            className="bg-gradient-to-br from-[#3B2E8C] to-[#F2941D] text-white rounded-full px-4 py-2 text-sm font-semibold hover:opacity-90 transition-opacity shrink-0"
          >
            Add driver
          </Link>
        </div>

        <div className="flex flex-col gap-2">
          {drivers.length === 0 && <p className="text-sm text-gray-400">No drivers added yet.</p>}
          {drivers.map((d) => {
            const expiringSoon = d.licenseExpiry && d.licenseExpiry >= now && d.licenseExpiry <= soon;
            const expired = d.licenseExpiry && d.licenseExpiry < now;
            return (
              <Link
                key={d.id}
                href={`/fleet/drivers/${d.id}`}
                className="bg-white border border-gray-200 rounded-2xl p-4 flex items-center gap-3 hover:shadow-sm transition-shadow"
              >
                <span className="w-10 h-10 rounded-xl bg-[#F2941D]/10 text-[#F2941D] flex items-center justify-center shrink-0">
                  <ProfileIcon size={20} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-semibold">{d.name}</p>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${statusStyle[d.status] ?? statusStyle.inactive}`}>
                      {d.status}
                    </span>
                    {expired && <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-red-50 text-red-600">License expired</span>}
                    {!expired && expiringSoon && (
                      <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-amber-50 text-amber-600">License expiring soon</span>
                    )}
                  </div>
                  <p className="text-xs text-gray-400 truncate">
                    {d.licenseNumber} {d.phone ? `· ${d.phone}` : ""}
                  </p>
                </div>
                <p className="text-xs text-gray-400 shrink-0">
                  {d.vehicles.length} vehicle{d.vehicles.length === 1 ? "" : "s"}
                </p>
              </Link>
            );
          })}
        </div>
      </main>
    </div>
  );
}
