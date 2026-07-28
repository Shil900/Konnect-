import { getServerSession } from "next-auth";
import { redirect, notFound } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";
import MeetingPasswordGate from "@/components/MeetingPasswordGate";

export default async function MeetingRoomPage({
  params,
}: {
  params: { roomCode: string };
}) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");
  const userId = (session.user as any).id as string;

  const [meeting, me, others] = await Promise.all([
    prisma.meeting.findUnique({ where: { roomCode: params.roomCode } }),
    prisma.user.findUnique({ where: { id: userId } }),
    prisma.user.findMany({ where: { id: { not: userId } }, orderBy: { name: "asc" } }),
  ]);

  if (!meeting || !me) notFound();
  const isHost = meeting.hostId === userId;

  // A breakout room's own room page needs to know the parent meeting's
  // roomCode so the "Return to main room" control has somewhere to go.
  const parent = meeting.parentMeetingId
    ? await prisma.meeting.findUnique({ where: { id: meeting.parentMeetingId } })
    : null;

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4">
        <MeetingPasswordGate
          meetingId={meeting.id}
          roomCode={meeting.roomCode}
          title={meeting.title}
          currentUserId={userId}
          currentUserName={me.name}
          currentUserInitials={me.avatarInitials ?? "?"}
          inviteUsers={others.map((u) => ({ id: u.id, name: u.name, title: u.title }))}
          isHost={isHost}
          hasPassword={Boolean(meeting.password) && !isHost}
          parentRoomCode={parent?.roomCode ?? null}
        />
      </main>
    </div>
  );
}
