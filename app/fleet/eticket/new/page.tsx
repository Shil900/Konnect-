import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";
import NewETicketForm from "@/components/NewETicketForm";

export default async function NewETicketPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");
  const userId = (session.user as any).id as string;

  const me = await prisma.user.findUnique({ where: { id: userId }, include: { fleetManagerProfile: true } });
  const canOpen = Boolean(me?.isAdmin || me?.fleetManagerProfile?.status === "active");

  if (!canOpen) {
    return (
      <div className="flex gap-4">
        <Nav />
        <main className="flex-1 min-w-0 py-4 max-w-lg">
          <div className="bg-white border border-gray-200 rounded-2xl p-6 text-sm text-gray-600">
            <p className="font-medium mb-1">Transport/fleet management staff only</p>
            <p className="text-gray-500">
              Opening an E-Ticket is a transport-office action. If you're the transport officer or a fleet manager, link
              your account from your{" "}
              <Link href="/fleet/managers" className="text-[#3B2E8C] hover:underline">
                management profile
              </Link>{" "}
              first.
            </p>
          </div>
        </main>
      </div>
    );
  }

  const [vehicles, drivers] = await Promise.all([
    prisma.vehicle.findMany({ orderBy: { regNumber: "asc" }, select: { id: true, regNumber: true, make: true, model: true, odometer: true } }),
    prisma.driver.findMany({ where: { status: "active" }, orderBy: { name: "asc" }, select: { id: true, name: true, licenseNumber: true } }),
  ]);

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 flex justify-center">
        <NewETicketForm vehicles={vehicles} drivers={drivers} />
      </main>
    </div>
  );
}
