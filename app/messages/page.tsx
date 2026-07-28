import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";
import StartConversationForm from "@/components/StartConversationForm";
import ConversationList from "@/components/ConversationList";

export default async function MessagesPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");
  const userId = (session.user as any).id as string;

  const [memberships, users] = await Promise.all([
    prisma.conversationParticipant.findMany({
      where: { userId },
      include: {
        conversation: {
          include: {
            participants: { include: { user: true } },
            messages: { orderBy: { createdAt: "desc" }, take: 1 },
          },
        },
      },
    }),
    prisma.user.findMany({ where: { id: { not: userId } }, orderBy: { name: "asc" } }),
  ]);

  const conversations = memberships
    .map((m) => ({ ...m.conversation, myLastReadAt: m.lastReadAt }))
    .sort((a, b) => {
      const aTime = a.messages[0]?.createdAt ?? a.createdAt;
      const bTime = b.messages[0]?.createdAt ?? b.createdAt;
      return bTime.getTime() - aTime.getTime();
    });

  const summaries = conversations.map((c) => {
    const other = c.participants.find((p) => p.userId !== userId)?.user;
    const last = c.messages[0];
    const unread = Boolean(last && last.createdAt > c.myLastReadAt && last.senderId !== userId);
    return {
      id: c.id,
      isGroup: c.isGroup,
      // Group chats show the channel name + member count instead of a
      // single "other person" -- there isn't one once there are 3+ people.
      name: c.isGroup ? c.name ?? "Group chat" : null,
      memberCount: c.isGroup ? c.participants.length : null,
      other:
        !c.isGroup && other
          ? {
              id: other.id,
              name: other.name,
              avatarUrl: other.avatarUrl,
              avatarInitials: other.avatarInitials,
            }
          : null,
      lastMessage: last?.content ?? null,
      lastMessageAt: last?.createdAt.toISOString() ?? null,
      lastSenderId: last?.senderId ?? null,
      unread,
    };
  });

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 max-w-xl">
        <h1 className="text-lg font-semibold mb-3">Messages</h1>

        <StartConversationForm
          users={users.map((u) => ({ id: u.id, name: u.name, title: u.title }))}
        />

        <div className="flex items-baseline justify-between mb-2">
          <h2 className="text-sm font-semibold text-gray-700">All conversations</h2>
          <span className="text-xs text-gray-400">
            {conversations.length} conversation{conversations.length === 1 ? "" : "s"}
          </span>
        </div>

        <ConversationList initial={summaries} currentUserId={userId} />
      </main>
    </div>
  );
}
