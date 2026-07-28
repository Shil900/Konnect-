import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";
import NotificationsList from "@/components/NotificationsList";

export default async function NotificationsPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");

  const userId = (session.user as any).id as string;

  const notifications = await prisma.notification.findMany({
    where: { recipientId: userId },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4">
        <h1 className="text-lg font-semibold mb-3">Notifications</h1>
        <NotificationsList
          initial={notifications.map((n) => ({
            id: n.id,
            type: n.type,
            message: n.message,
            read: n.read,
            createdAt: n.createdAt.toISOString(),
          }))}
        />
      </main>
    </div>
  );
}
