import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";
import DepartmentManager from "@/components/DepartmentManager";

export default async function DepartmentAdminPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");
  const userId = (session.user as any).id as string;

  const me = await prisma.user.findUnique({ where: { id: userId } });
  if (!me) redirect("/signin");

  if (!me.isAdmin) {
    return (
      <div className="flex gap-4">
        <Nav />
        <main className="flex-1 min-w-0 py-4">
          <div className="bg-white border border-gray-200 rounded-2xl p-6">
            <h1 className="text-lg font-semibold mb-1">Admins only</h1>
            <p className="text-sm text-gray-500">
              Department management is restricted to admin accounts. Ask an existing admin to grant
              you access if you need it.
            </p>
          </div>
        </main>
      </div>
    );
  }

  const [departments, employees] = await Promise.all([
    prisma.group.findMany({
      where: { kind: "department" },
      orderBy: { name: "asc" },
      include: { members: true, posts: true },
    }),
    prisma.user.findMany({ orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 max-w-2xl">
        <h1 className="text-lg font-semibold mb-1">Department management</h1>
        <p className="text-xs text-gray-400 mb-5">
          Create, rename, or remove departments, and move employees between them. Changes here show up
          immediately in the Directory and Groups.
        </p>

        <DepartmentManager
          initialDepartments={departments.map((d) => ({
            id: d.id,
            name: d.name,
            description: d.description,
            memberCount: d.members.length,
            postCount: d.posts.length,
          }))}
          employees={employees.map((e) => ({ id: e.id, name: e.name, team: e.team }))}
        />
      </main>
    </div>
  );
}
