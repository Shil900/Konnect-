import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";
import NewVehicleForm from "@/components/NewVehicleForm";

export default async function NewVehiclePage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");

  const drivers = await prisma.driver.findMany({
    where: { status: "active" },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 flex justify-center">
        <NewVehicleForm drivers={drivers} />
      </main>
    </div>
  );
}
