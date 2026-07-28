import { prisma } from "@/lib/prisma";

// One row per distinct attendee, aggregating every MeetingParticipant row
// they have for this meeting (they may have left and rejoined more than
// once) into a session list + total duration -- shared by the JSON
// attendance view and the CSV export so the two can never drift apart.
export async function getMeetingAttendance(meetingId: string) {
  const rows = await prisma.meetingParticipant.findMany({
    where: { meetingId },
    include: { user: true },
    orderBy: { joinedAt: "asc" },
  });

  const byUser = new Map<
    string,
    { userId: string; name: string; title: string | null; sessions: { joinedAt: Date; leftAt: Date | null }[] }
  >();

  for (const r of rows) {
    const entry = byUser.get(r.userId) ?? {
      userId: r.userId,
      name: r.user.name,
      title: r.user.title,
      sessions: [],
    };
    entry.sessions.push({ joinedAt: r.joinedAt, leftAt: r.leftAt });
    byUser.set(r.userId, entry);
  }

  const now = new Date();
  return Array.from(byUser.values()).map((entry) => {
    const durationMs = entry.sessions.reduce(
      (sum, s) => sum + ((s.leftAt ?? now).getTime() - s.joinedAt.getTime()),
      0
    );
    return {
      userId: entry.userId,
      name: entry.name,
      title: entry.title,
      firstJoin: entry.sessions[0].joinedAt,
      lastLeft: entry.sessions[entry.sessions.length - 1].leftAt,
      durationMinutes: Math.max(1, Math.round(durationMs / 60000)),
      sessions: entry.sessions,
    };
  });
}
