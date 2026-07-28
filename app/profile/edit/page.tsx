import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";
import EditProfileForm from "@/components/EditProfileForm";

export default async function EditProfilePage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");
  const userId = (session.user as any).id as string;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { supervisor: true },
  });

  if (!user) redirect("/signin");

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 max-w-2xl">
        <h1 className="text-lg font-semibold mb-1">Edit profile</h1>
        <p className="text-xs text-gray-400 mb-5">
          This is how you show up across KenGen Connect -- your posts, the directory, and messages.
        </p>

        <EditProfileForm
          userId={user.id}
          initial={{
            name: user.name ?? "",
            title: user.title ?? "",
            team: user.team ?? "",
            station: user.station ?? "",
            phone: user.phone ?? "",
            bio: user.bio ?? "",
            avatarUrl: user.avatarUrl ?? "",
            avatarInitials: user.avatarInitials ?? "",
            skills: user.skills ?? "",
            certifications: user.certifications ?? "",
          }}
          readOnly={{
            email: user.email,
            staffNumber: user.staffNumber,
            supervisorName: user.supervisor?.name ?? null,
          }}
        />
      </main>
    </div>
  );
}
