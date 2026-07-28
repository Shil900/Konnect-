import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";
import Avatar from "@/components/Avatar";
import EventRsvpButtons from "@/components/EventRsvpButtons";
import EventsCalendarWidget, {
  type CalendarEventMarker,
  type CalendarRecurringMarker,
} from "@/components/EventsCalendarWidget";
import { daysUntilNextOccurrence, yearsSince, formatMonthDay } from "@/lib/celebrations";

const UPCOMING_WINDOW_DAYS = 30;

function formatWhen(start: Date, end: Date | null) {
  const dateStr = start.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  const startTime = start.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  if (!end) return `${dateStr} · ${startTime}`;
  const endTime = end.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  return `${dateStr} · ${startTime} - ${endTime}`;
}

const kindBadge: Record<string, string> = {
  event: "bg-[#3B2E8C]/10 text-[#3B2E8C]",
  celebration: "bg-[#F2941D]/10 text-[#F2941D]",
};

export default async function EventsPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");
  const userId = (session.user as any).id as string;

  const now = new Date();
  const [upcomingEvents, pastEvents, celebrationPeople] = await Promise.all([
    prisma.event.findMany({
      where: { startAt: { gte: now } },
      orderBy: { startAt: "asc" },
      include: { author: true, attendees: true, group: true },
    }),
    prisma.event.findMany({
      where: { startAt: { lt: now } },
      orderBy: { startAt: "desc" },
      take: 10,
      include: { author: true, attendees: true },
    }),
    prisma.user.findMany({
      where: { OR: [{ dateOfBirth: { not: null } }, { hireDate: { not: null } }] },
    }),
  ]);

  const birthdays = celebrationPeople
    .filter((p) => p.dateOfBirth)
    .map((p) => ({ user: p, daysUntil: daysUntilNextOccurrence(p.dateOfBirth!) }));
  const anniversaries = celebrationPeople
    .filter((p) => p.hireDate)
    .map((p) => ({
      user: p,
      daysUntil: daysUntilNextOccurrence(p.hireDate!),
      years: yearsSince(p.hireDate!) + (daysUntilNextOccurrence(p.hireDate!) === 0 ? 0 : 1),
    }));

  const todaysBirthdays = birthdays.filter((b) => b.daysUntil === 0);
  const upcomingBirthdays = birthdays
    .filter((b) => b.daysUntil > 0 && b.daysUntil <= UPCOMING_WINDOW_DAYS)
    .sort((a, b) => a.daysUntil - b.daysUntil);
  const todaysAnniversaries = anniversaries.filter((a) => a.daysUntil === 0);
  const upcomingAnniversaries = anniversaries
    .filter((a) => a.daysUntil > 0 && a.daysUntil <= UPCOMING_WINDOW_DAYS)
    .sort((a, b) => a.daysUntil - b.daysUntil);

  // Calendar markers -- exact-date events (both kinds, upcoming + past so
  // browsing back a month still shows what happened) plus recurring
  // birthday/anniversary markers that repeat every year on the same
  // month/day.
  const eventMarkers: CalendarEventMarker[] = [...upcomingEvents, ...pastEvents].map((e) => ({
    date: e.startAt.toISOString(),
    label: e.title,
    type: e.kind === "celebration" ? "celebration" : "event",
  }));
  const recurringMarkers: CalendarRecurringMarker[] = [
    ...celebrationPeople
      .filter((p) => p.dateOfBirth)
      .map((p) => ({
        month: p.dateOfBirth!.getMonth() + 1,
        day: p.dateOfBirth!.getDate(),
        label: `${p.name}'s birthday`,
        type: "birthday" as const,
        userId: p.id,
      })),
    ...celebrationPeople
      .filter((p) => p.hireDate)
      .map((p) => ({
        month: p.hireDate!.getMonth() + 1,
        day: p.hireDate!.getDate(),
        label: `${p.name}'s work anniversary`,
        type: "anniversary" as const,
        userId: p.id,
      })),
  ];

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 max-w-2xl">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-lg font-semibold">Events</h1>
            <p className="text-xs text-gray-400">
              Townhalls, trainings, birthdays, and work anniversaries across KenGen
            </p>
          </div>
          <Link
            href="/events/new"
            className="bg-gradient-to-br from-[#3B2E8C] to-[#F2941D] text-white rounded-full px-4 py-2 text-sm font-semibold hover:opacity-90 transition-opacity shrink-0"
          >
            New
          </Link>
        </div>

        <EventsCalendarWidget events={eventMarkers} recurring={recurringMarkers} />

        <h2 className="text-sm font-semibold text-gray-700 mb-2">Upcoming events</h2>
        <div className="flex flex-col gap-2 mb-6">
          {upcomingEvents.length === 0 && (
            <p className="text-sm text-gray-400">No upcoming events -- be the first to schedule one.</p>
          )}
          {upcomingEvents.map((e) => {
            const likes = e.attendees.filter((a) => a.status === "like").length;
            const mine = e.attendees.find((a) => a.userId === userId)?.status ?? null;
            return (
              <div key={e.id} className="bg-white border border-gray-200 rounded-2xl p-4">
                <div className="flex items-start justify-between gap-3 mb-1">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-0.5">
                      <p className="font-semibold text-[15px]">{e.title}</p>
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-medium shrink-0 ${
                          kindBadge[e.kind] ?? kindBadge.event
                        }`}
                      >
                        {e.kind === "celebration" ? "Celebration" : "Event"}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500">{formatWhen(e.startAt, e.endAt)}</p>
                    {e.location && <p className="text-xs text-gray-400 mt-0.5">📍 {e.location}</p>}
                  </div>
                  {e.group && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-gray-50 text-gray-500 shrink-0">
                      {e.group.name}
                    </span>
                  )}
                </div>
                {e.description && <p className="text-sm text-gray-600 mb-2">{e.description}</p>}
                <div className="flex items-center justify-between">
                  <EventRsvpButtons eventId={e.id} myStatus={mine} />
                  <span className="text-xs text-gray-400">
                    {likes} like{likes === 1 ? "" : "s"} · hosted by {e.author.name}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {pastEvents.length > 0 && (
          <>
            <h2 className="text-sm font-semibold text-gray-700 mb-2">Past events</h2>
            <div className="flex flex-col gap-2 mb-6">
              {pastEvents.map((e) => (
                <div key={e.id} className="bg-gray-50 rounded-2xl p-4">
                  <div className="flex items-center gap-2 flex-wrap mb-0.5">
                    <p className="font-medium text-sm text-gray-600">{e.title}</p>
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-medium shrink-0 ${
                        kindBadge[e.kind] ?? kindBadge.event
                      }`}
                    >
                      {e.kind === "celebration" ? "Celebration" : "Event"}
                    </span>
                  </div>
                  <p className="text-xs text-gray-400">{formatWhen(e.startAt, e.endAt)}</p>
                </div>
              ))}
            </div>
          </>
        )}

        {(todaysBirthdays.length > 0 || todaysAnniversaries.length > 0) && (
          <div className="bg-gradient-to-br from-[#3B2E8C]/5 to-[#F2941D]/5 border border-[#F2941D]/30 rounded-2xl p-4 mb-4">
            <p className="text-sm font-semibold mb-3">🎉 Celebrating today</p>
            <div className="flex flex-col gap-2">
              {todaysBirthdays.map(({ user }) => (
                <Link
                  key={`bday-${user.id}`}
                  href={`/profile/${user.id}`}
                  className="flex items-center gap-3 hover:bg-white/60 rounded-xl px-2 py-1.5 -mx-2 transition-colors"
                >
                  <Avatar url={user.avatarUrl} initials={user.avatarInitials} size={40} textSize="text-sm" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{user.name}</p>
                    <p className="text-xs text-gray-500">🎂 It's their birthday today!</p>
                  </div>
                </Link>
              ))}
              {todaysAnniversaries.map(({ user, years }) => (
                <Link
                  key={`anniv-${user.id}`}
                  href={`/profile/${user.id}`}
                  className="flex items-center gap-3 hover:bg-white/60 rounded-xl px-2 py-1.5 -mx-2 transition-colors"
                >
                  <Avatar url={user.avatarUrl} initials={user.avatarInitials} size={40} textSize="text-sm" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{user.name}</p>
                    <p className="text-xs text-gray-500">
                      🏅 {years} {years === 1 ? "year" : "years"} at KenGen today!
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {(upcomingBirthdays.length > 0 || upcomingAnniversaries.length > 0) && (
          <>
            <h2 className="text-sm font-semibold text-gray-700 mb-2">Upcoming celebrations</h2>
            <div className="bg-white border border-gray-200 rounded-2xl p-4">
              <div className="flex flex-col gap-2">
                {upcomingBirthdays.map(({ user, daysUntil }) => (
                  <Link
                    key={`ubday-${user.id}`}
                    href={`/profile/${user.id}`}
                    className="flex items-center gap-3 hover:bg-gray-50 rounded-xl px-2 py-1.5 -mx-2 transition-colors"
                  >
                    <Avatar url={user.avatarUrl} initials={user.avatarInitials} size={36} textSize="text-xs" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">{user.name}</p>
                      <p className="text-xs text-gray-400">🎂 Birthday · {formatMonthDay(user.dateOfBirth!)}</p>
                    </div>
                    <span className="text-xs text-gray-400 shrink-0">
                      in {daysUntil} {daysUntil === 1 ? "day" : "days"}
                    </span>
                  </Link>
                ))}
                {upcomingAnniversaries.map(({ user, daysUntil, years }) => (
                  <Link
                    key={`uanniv-${user.id}`}
                    href={`/profile/${user.id}`}
                    className="flex items-center gap-3 hover:bg-gray-50 rounded-xl px-2 py-1.5 -mx-2 transition-colors"
                  >
                    <Avatar url={user.avatarUrl} initials={user.avatarInitials} size={36} textSize="text-xs" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">{user.name}</p>
                      <p className="text-xs text-gray-400">
                        🏅 {years} {years === 1 ? "year" : "years"} · {formatMonthDay(user.hireDate!)}
                      </p>
                    </div>
                    <span className="text-xs text-gray-400 shrink-0">
                      in {daysUntil} {daysUntil === 1 ? "day" : "days"}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
