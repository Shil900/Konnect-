import { getServerSession } from "next-auth";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";
import MessageThread from "@/components/MessageThread";
import Avatar from "@/components/Avatar";
import PresenceDot from "@/components/PresenceDot";

export default async function ConversationPage({
  params,
}: {
  params: { id: string };
}) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");
  const userId = (session.user as any).id as string;

  const conversation = await prisma.conversation.findUnique({
    where: { id: params.id },
    include: {
      participants: { include: { user: true } },
      messages: { orderBy: { createdAt: "asc" }, include: { sender: true }, take: 200 },
    },
  });

  if (!conversation) notFound();
  const isParticipant = conversation.participants.some((p) => p.userId === userId);
  if (!isParticipant) notFound();

  await prisma.conversationParticipant.update({
    where: { conversationId_userId: { conversationId: conversation.id, userId } },
    data: { lastReadAt: new Date() },
  });

  const other = conversation.participants.find((p) => p.userId !== userId)?.user;

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 max-w-xl flex flex-col">
        <div className="flex items-center gap-3 pb-3 border-b border-gray-100 mb-1">
          <Link href="/messages" className="text-accent text-sm">
            ←
          </Link>
          {conversation.isGroup ? (
            <>
              <div className="w-9 h-9 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 shrink-0">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 5 18.5V20" />
                  <circle cx="9.5" cy="8" r="3" />
                  <path d="M16 14.5A3 3 0 0 1 19 17.5V20" />
                  <circle cx="16.5" cy="7.5" r="2.3" />
                </svg>
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-sm truncate">{conversation.name ?? "Group chat"}</p>
                <p className="text-xs text-gray-400 truncate">
                  {conversation.participants.map((p) => p.user.name).join(", ")}
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="relative shrink-0">
                <Avatar url={other?.avatarUrl} initials={other?.avatarInitials} size={36} textSize="text-xs" />
                {other?.id && (
                  <PresenceDot userId={other.id} className="absolute -bottom-0.5 -right-0.5 w-3 h-3" />
                )}
              </div>
              <p className="font-semibold text-sm">{other?.name ?? "Conversation"}</p>
            </>
          )}
        </div>

        <MessageThread
          conversationId={conversation.id}
          currentUserId={userId}
          initialMessages={conversation.messages.map((m) => ({
            id: m.id,
            content: m.content,
            createdAt: m.createdAt.toISOString(),
            senderId: m.senderId,
            sender: { name: m.sender.name, avatarInitials: m.sender.avatarInitials },
          }))}
        />
      </main>
    </div>
  );
}
