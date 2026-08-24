import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";
import { GearIcon } from "@/components/icons";

const statusStyle: Record<string, string> = {
  active: "bg-emerald-50 text-emerald-600",
  inactive: "bg-gray-100 text-gray-500",
};

export default async function ManagersPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");

  const managers = await prisma.manager.findMany({ orderBy: { name: "asc" } });

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 max-w-2xl">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-lg font-semibold">Management profiles</h1>
            <p className="text-xs text-gray-400">Fleet managers, transport officers, and operations staff</p>
          </div>
          <Link
            href="/fleet/managers/new"
            className="bg-gradient-to-br from-[#3B2E8C] to-[#F2941D] text-white rounded-full px-4 py-2 text-sm font-semibold hover:opacity-90 transition-opacity shrink-0"
          >
            Add profile
          </Link>
        </div>

        <div className="flex flex-col gap-2">
          {managers.length === 0 && <p className="text-sm text-gray-400">No management profiles added yet.</p>}
          {managers.map((m) => (
            <Link
              key={m.id}
              href={`/fleet/managers/${m.id}`}
              className="bg-white border border-gray-200 rounded-2xl p-4 flex items-center gap-3 hover:shadow-sm transition-shadow"
            >
              <span className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <GearIcon size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-semibold">{m.name}</p>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${statusStyle[m.status] ?? statusStyle.inactive}`}>
                    {m.status}
                  </span>
                </div>
                <p className="text-xs text-gray-400 truncate">
                  {m.position ?? "—"} {m.department ? `· ${m.department}` : ""}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}
