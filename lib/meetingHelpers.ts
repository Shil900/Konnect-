import { prisma } from "@/lib/prisma";
import { sendMeetingInviteEmail } from "@/lib/email";
import { notifyUsers } from "@/lib/notify";

export { RECURRENCE_OPTIONS } from "@/lib/meetingConstants";

export function randomRoomCode() {
  // Short, shareable, Zoom-style room code e.g. "kgn-482-917"
  const part = () => Math.floor(100 + Math.random() * 900);
  return `kgn-${part()}-${part()}`;
}

export async function uniqueRoomCode() {
  let roomCode = randomRoomCode();
  for (let i = 0; i < 5; i++) {
    const clash = await prisma.meeting.findUnique({ where: { roomCode } });
    if (!clash) break;
    roomCode = randomRoomCode();
  }
  return roomCode;
}

// One occurrence date per step of the recurrence, starting at `start`.
// This generates real, concrete dates up front rather than a live RRULE
// engine -- simple, and every occurrence is a real Meeting row you can
// individually reschedule/cancel/RSVP to later.
export function generateOccurrences(
  start: Date,
  recurrence: string,
  endAt: Date | null,
  maxOccurrences = 52
): Date[] {
  const dates: Date[] = [new Date(start)];
  if (!recurrence) return dates;

  const step = (d: Date) => {
    const next = new Date(d);
    if (recurrence === "daily") next.setDate(next.getDate() + 1);
    else if (recurrence === "weekly") next.setDate(next.getDate() + 7);
    else if (recurrence === "monthly") next.setMonth(next.getMonth() + 1);
    return next;
  };

  let cursor = start;
  while (dates.length < maxOccurrences) {
    cursor = step(cursor);
    if (endAt && cursor > endAt) break;
    dates.push(new Date(cursor));
  }
  return dates;
}

export function buildMeetingUrl(roomCode: string) {
  const base = process.env.NEXTAUTH_URL || "http://localhost:3000";
  return `${base.replace(/\/$/, "")}/meetings/${roomCode}`;
}

// Resolves who should be invited to a meeting from either an explicit
// list of user ids ("specific"), every member of a Group ("group" -- e.g.
// a department-wide meeting), or literally every employee ("everyone" --
// admin-only, enforced by the caller: see the isAdmin check in
// app/api/meetings/route.ts before this is ever reached with that scope).
// Mirrors the same "resolve audience in one shared function" pattern used
// for course enrollment (lib/courseAudience.ts).
export async function resolveInviteUserIds(opts: {
  inviteScope?: string | null;
  inviteUserIds?: string[];
  inviteGroupId?: string | null;
}): Promise<string[]> {
  if (opts.inviteScope === "everyone") {
    const everyone = await prisma.user.findMany({ select: { id: true } });
    return everyone.map((u) => u.id);
  }
  if (opts.inviteScope === "group" && opts.inviteGroupId) {
    const members = await prisma.groupMember.findMany({
      where: { groupId: opts.inviteGroupId },
      select: { userId: true },
    });
    return members.map((m) => m.userId);
  }
  if (opts.inviteScope === "specific" && Array.isArray(opts.inviteUserIds)) {
    return opts.inviteUserIds.filter((id): id is string => typeof id === "string" && id.length > 0);
  }
  return [];
}

// Creates MeetingInvite rows + in-app notifications for everyone invited,
// and best-effort emails them too (silently skipped if SMTP isn't
// configured -- same "don't fail the whole action over an optional
// integration" rule used for course-publish notifications).
export async function inviteUsersToMeeting(
  meetingId: string,
  userIds: string[],
  opts: { title: string; hostName: string; roomCode: string; scheduledAt: Date | null }
) {
  const targets = Array.from(new Set(userIds));
  if (targets.length === 0) return;

  // SQLite's createMany doesn't support `skipDuplicates` (unlike
  // Postgres/MySQL) -- filter out anyone who already has an invite row
  // first instead, so re-inviting the same people to an already-scheduled
  // meeting doesn't throw on the @@unique([meetingId, userId]) constraint.
  const existing = await prisma.meetingInvite.findMany({
    where: { meetingId, userId: { in: targets } },
    select: { userId: true },
  });
  const already = new Set(existing.map((e) => e.userId));
  const newTargets = targets.filter((id) => !already.has(id));

  if (newTargets.length > 0) {
    await prisma.meetingInvite.createMany({
      data: newTargets.map((userId) => ({ meetingId, userId })),
    });
  }

  const message = `${opts.hostName} invited you to a meeting: ${opts.title}`;
  await notifyUsers(targets, {
    type: "meeting",
    message,
    link: `/meetings/${opts.roomCode}`,
  });

  const url = buildMeetingUrl(opts.roomCode);
  const users = await prisma.user.findMany({
    where: { id: { in: targets } },
    select: { email: true },
  });
  for (const u of users) {
    try {
      await sendMeetingInviteEmail(u.email, {
        title: opts.title,
        hostName: opts.hostName,
        url,
        scheduledAt: opts.scheduledAt,
      });
    } catch {
      // Email isn't configured, or this one address failed -- the in-app
      // invite/notification above already went through, so this is a
      // nice-to-have, not a hard requirement.
    }
  }
}

// Broadcasts (or targets one user) a MeetingSignal so every polling
// client picks it up -- used for host actions (lock, end, mute-all,
// remove, etc.) alongside the existing WebRTC offer/answer/ice signals.
export async function sendMeetingControlSignal(
  meetingId: string,
  senderId: string,
  targetId: string | null,
  action: string,
  extra: Record<string, unknown> = {}
) {
  await prisma.meetingSignal.create({
    data: {
      meetingId,
      senderId,
      targetId,
      type: "control",
      payload: JSON.stringify({ action, ...extra }),
    },
  });
}

export async function logMeetingAction(
  meetingId: string,
  actorId: string,
  action: string,
  detail?: string
) {
  await prisma.meetingAuditLog.create({ data: { meetingId, actorId, action, detail } });
}

// host: always allowed. cohost: allowed only for the "lighter" moderation
// actions -- lock/unlock/end/assigning-or-revoking-a-cohost stay
// host-only, same "leaders are admin-assigned, never self-appointed"
// spirit used for group leadership.
const COHOST_ALLOWED_ACTIONS = new Set(["mute-all", "admit", "remove", "stop-share", "pin", "create-poll", "close-poll"]);

export async function requireMeetingHostOrCohost(meetingId: string, userId: string, action: string) {
  const meeting = await prisma.meeting.findUnique({ where: { id: meetingId } });
  if (!meeting) return { error: "Meeting not found" as const };

  if (meeting.hostId === userId) return { meeting };

  const participant = await prisma.meetingParticipant.findFirst({
    where: { meetingId, userId, role: "cohost" },
  });
  if (participant && COHOST_ALLOWED_ACTIONS.has(action)) return { meeting };

  return { error: "Only the host or a co-host can do that." as const };
}

// Used to gate the "lighter" in-meeting extras (chat, polls) -- anyone
// currently admitted to the call, not just the host/cohost.
export async function requireMeetingParticipant(meetingId: string, userId: string) {
  const meeting = await prisma.meeting.findUnique({ where: { id: meetingId } });
  if (!meeting) return { error: "Meeting not found" as const };
  if (meeting.hostId === userId) return { meeting };

  const participant = await prisma.meetingParticipant.findFirst({
    where: { meetingId, userId, status: "admitted" },
  });
  if (!participant) return { error: "You're not part of this meeting." as const };
  return { meeting };
}
