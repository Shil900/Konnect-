import { getServerSession } from "next-auth";
import { redirect, notFound } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";
import NewManagerForm from "@/components/NewManagerForm";

export default async function EditManagerPage({ params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");

  const manager = await prisma.manager.findUnique({ where: { id: params.id } });
  if (!manager) notFound();

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 flex justify-center">
        <NewManagerForm manager={manager} />
      </main>
    </div>
  );
}
