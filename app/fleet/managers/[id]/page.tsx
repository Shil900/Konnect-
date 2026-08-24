import { getServerSession } from "next-auth";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";
import FleetDeleteButton from "@/components/FleetDeleteButton";
import ManagerLinkButton from "@/components/ManagerLinkButton";

const statusStyle: Record<string, string> = {
  active: "bg-emerald-50 text-emerald-600",
  inactive: "bg-gray-100 text-gray-500",
};

export default async function ManagerDetailPage({ params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");
  const userId = (session.user as any).id as string;

  const [manager, me] = await Promise.all([
    prisma.manager.findUnique({ where: { id: params.id } }),
    prisma.user.findUnique({ where: { id: userId }, select: { isAdmin: true } }),
  ]);
  if (!manager) notFound();

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 max-w-2xl">
        <Link href="/fleet/managers" className="text-xs text-gray-400 hover:text-gray-600">
          ← All management profiles
        </Link>

        <div className="bg-white border border-gray-200 rounded-2xl p-5 mt-2">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg font-semibold">{manager.name}</h1>
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${statusStyle[manager.status] ?? statusStyle.inactive}`}>
                  {manager.status}
                </span>
              </div>
              <p className="text-sm text-gray-500">
                {manager.position ?? "—"} {manager.department ? `· ${manager.department}` : ""}
              </p>
            </div>
            <div className="flex gap-2 shrink-0">
              <Link
                href={`/fleet/managers/${manager.id}/edit`}
                className="text-xs text-[#3B2E8C] border border-[#3B2E8C]/30 rounded-md px-3 py-1.5 hover:bg-[#3B2E8C]/5"
              >
                Edit
              </Link>
              {me?.isAdmin && (
                <FleetDeleteButton
                  apiPath={`/api/fleet/managers/${manager.id}`}
                  redirectTo="/fleet/managers"
                  confirmMessage={`Delete ${manager.name}'s profile? This can't be undone.`}
                />
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-4 text-sm">
            <div>
              <p className="text-xs text-gray-400">Phone</p>
              <p className="font-medium">{manager.phone ?? "—"}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400">Email</p>
              <p className="font-medium truncate">{manager.email ?? "—"}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400">Employee ID</p>
              <p className="font-medium">{manager.employeeId ?? "—"}</p>
            </div>
          </div>

          {manager.notes && <p className="text-sm text-gray-600 mt-4 border-t border-gray-100 pt-3">{manager.notes}</p>}

          <div className="mt-4 border-t border-gray-100 pt-3">
            <p className="text-xs text-gray-400 mb-1.5">Login account</p>
            <ManagerLinkButton
              managerId={manager.id}
              linkedToMe={manager.userId === userId}
              linkedToSomeoneElse={Boolean(manager.userId) && manager.userId !== userId}
              canUnlink={Boolean(me?.isAdmin)}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
