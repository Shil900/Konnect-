import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";
import NewMeetingForm from "@/components/NewMeetingForm";
import JoinMeetingForm from "@/components/JoinMeetingForm";
import InviteToMeetingButton from "@/components/InviteToMeetingButton";
import MeetingRsvpButtons from "@/components/MeetingRsvpButtons";

function timeAgo(date: Date) {
  const mins = Math.round((Date.now() - date.getTime()) / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

function formatWhen(date: Date) {
  return date.toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default async function MeetingsPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");
  const userId = (session.user as any).id as string;

  const [meetings, users, groups, viewer] = await Promise.all([
    prisma.meeting.findMany({
      where: {
        OR: [
          { hostId: userId },
          { participants: { some: { userId } } },
          { invites: { some: { userId } } },
        ],
      },
      orderBy: { createdAt: "desc" },
      include: {
        host: true,
        participants: { where: { leftAt: null }, include: { user: true } },
        invites: true,
      },
    }),
    prisma.user.findMany({ where: { id: { not: userId } }, orderBy: { name: "asc" } }),
    prisma.group.findMany({ orderBy: { name: "asc" } }),
    prisma.user.findUnique({ where: { id: userId }, select: { isAdmin: true } }),
  ]);

  const userOptions = users.map((u) => ({ id: u.id, name: u.name, title: u.title }));
  const groupOptions = groups.map((g) => ({ id: g.id, name: g.name }));

  const now = Date.now();
  const isLive = (m: (typeof meetings)[number]) => m.participants.length > 0;
  const isUpcoming = (m: (typeof meetings)[number]) =>
    !isLive(m) && !!m.scheduledAt && m.scheduledAt.getTime() > now;

  const upcoming = meetings.filter(isUpcoming);
  const live = meetings.filter(isLive);
  const past = meetings.filter((m) => !isLive(m) && !isUpcoming(m));

  function MeetingCard({ m }: { m: (typeof meetings)[number] }) {
    const label = m.title || `Meeting ${m.roomCode}`;
    const isHost = m.hostId === userId;
    const myInvite = m.invites.find((i) => i.userId === userId);
    return (
      <div className="flex items-center justify-between gap-3 bg-white border border-gray-200 rounded-2xl p-4 hover:shadow-sm transition-shadow flex-wrap">
        <Link href={`/meetings/${m.roomCode}`} className="min-w-0 flex-1">
          <p className="text-sm font-medium truncate">
            {label}
            {m.recurrence && <span className="text-xs text-gray-400 font-normal"> · repeats {m.recurrence}</span>}
          </p>
          <p className="text-xs text-gray-400">
            Hosted by {m.host.name}
            {m.scheduledAt ? ` · ${formatWhen(m.scheduledAt)}` : ` · ${timeAgo(m.createdAt)}`}
            {m.password && " · 🔒 password"}
            {m.waitingRoomEnabled && " · waiting room"}
          </p>
        </Link>
        <div className="flex items-center gap-2 shrink-0">
          {m.participants.length > 0 ? (
            <span className="text-xs px-2 py-1 rounded-full bg-green-50 text-green-700 font-medium flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-green-600" /> Live · {m.participants.length}
            </span>
          ) : m.scheduledAt && m.scheduledAt.getTime() > now ? (
            <span className="text-xs text-gray-400">Upcoming</span>
          ) : (
            <span className="text-xs text-gray-400">Ended</span>
          )}
          {!isHost && m.scheduledAt && m.scheduledAt.getTime() > now && (
            <MeetingRsvpButtons meetingId={m.id} currentStatus={myInvite?.status ?? null} />
          )}
          {isHost && (
            <Link
              href={`/meetings/${m.roomCode}/attendance`}
              className="text-xs text-gray-500 border border-gray-200 rounded-full px-3 py-1.5 hover:bg-gray-50 transition-colors"
            >
              Attendance
            </Link>
          )}
          <InviteToMeetingButton users={userOptions} roomCode={m.roomCode} meetingLabel={label} />
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 max-w-xl">
        <h1 className="text-lg font-semibold mb-1">Meetings</h1>
        <p className="text-xs text-gray-400 mb-4">
          Live video calls, right in the browser -- great for team meetings and shift handovers. Best on
          the same office network since there's no relay server for tricky firewalls yet.
        </p>

        <div className="flex flex-col gap-2">
          <NewMeetingForm users={userOptions} groups={groupOptions} isAdmin={viewer?.isAdmin ?? false} />
          <JoinMeetingForm />
        </div>

        {upcoming.length > 0 && (
          <>
            <h2 className="text-sm font-semibold text-gray-700 mt-5 mb-2">Upcoming</h2>
            <div className="flex flex-col gap-2">
              {upcoming.map((m) => (
                <MeetingCard key={m.id} m={m} />
              ))}
            </div>
          </>
        )}

        {live.length > 0 && (
          <>
            <h2 className="text-sm font-semibold text-gray-700 mt-5 mb-2">Live now</h2>
            <div className="flex flex-col gap-2">
              {live.map((m) => (
                <MeetingCard key={m.id} m={m} />
              ))}
            </div>
          </>
        )}

        <div className="flex items-baseline justify-between mt-5 mb-2">
          <h2 className="text-sm font-semibold text-gray-700">Past meetings</h2>
          <span className="text-xs text-gray-400">
            {meetings.length} total
          </span>
        </div>
        <div className="flex flex-col gap-2">
          {meetings.length === 0 && (
            <p className="text-sm text-gray-400">No meetings yet -- start one above.</p>
          )}
          {past.map((m) => (
            <MeetingCard key={m.id} m={m} />
          ))}
        </div>
      </main>
    </div>
  );
}
