import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";
import NewFuelLogForm from "@/components/NewFuelLogForm";

export default async function NewFuelLogPage({ searchParams }: { searchParams: { vehicleId?: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");

  const [vehicles, drivers] = await Promise.all([
    prisma.vehicle.findMany({ orderBy: { regNumber: "asc" }, select: { id: true, regNumber: true, make: true, model: true } }),
    prisma.driver.findMany({ where: { status: "active" }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 flex justify-center">
        <NewFuelLogForm vehicles={vehicles} drivers={drivers} defaultVehicleId={searchParams.vehicleId} />
      </main>
    </div>
  );
}
