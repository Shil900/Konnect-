import { prisma } from "@/lib/prisma";
import { getIO } from "@/lib/socketServer";

// Every place in the app that wants to notify someone should go through
// here instead of hand-rolling `prisma.notification.create` + a socket
// emit -- before this existed, each route (likes, comments, courses,
// events, meeting invites...) repeated that pair slightly differently,
// which made it easy for a new trigger to forget the live push half.
// Centralizing it also means the day this needs a channel added (email,
// push, digest), there's exactly one place to change.
export type NotifyInput = {
  recipientId: string;
  type: string;
  message: string;
  actorId?: string | null;
  link?: string | null;
};

// Maps a notification `type` to the specific settings toggle that gates
// it (see /api/settings, Notifications section) -- null means "always
// send if pushNotifications is on", used for things too important to
// bury behind a category toggle (an admin department reassignment, a
// safety emergency broadcast) or that don't map cleanly to one of the
// spec's listed categories (a direct message).
const TYPE_TO_PREF: Record<string, keyof typeof PREF_DEFAULTS | null> = {
  like: "notifyLikesReactions",
  comment: "notifyCommentsReplies",
  mention: "notifyMentions",
  group: "notifyCommunityActivity",
  poll: "notifyCommunityActivity",
  idea: "notifyCommunityActivity",
  celebration: "notifyNewsAnnouncements",
  meeting: "notifyMeetingReminders",
  event: "notifyEventReminders",
  message: null,
  admin: null,
  emergency: null, // safety-critical -- never suppressed by a preference toggle
  security: null, // new/untrusted device sign-in alert -- never suppressed by a preference toggle
};

const PREF_DEFAULTS = {
  notifyLikesReactions: true,
  notifyCommentsReplies: true,
  notifyMentions: true,
  notifyCommunityActivity: true,
  notifyNewsAnnouncements: true,
  notifyMeetingReminders: true,
  notifyEventReminders: true,
};

type PrefRow = { id: string; pushNotifications: boolean } & typeof PREF_DEFAULTS;

// `emergency` bypasses the pushNotifications master switch too -- an
// active emergency broadcast shouldn't be silenceable by a notification
// preference the same way a "so-and-so liked your post" can be.
function allowed(type: string, prefs: PrefRow): boolean {
  if (type === "emergency" || type === "security") return true;
  if (!prefs.pushNotifications) return false;
  const prefField = TYPE_TO_PREF[type];
  if (prefField === undefined) return true; // unmapped type -- fail open, don't silently drop a new trigger
  if (prefField === null) return true;
  return prefs[prefField];
}

function emit(recipientId: string, payload: Record<string, unknown>) {
  getIO()?.to(`user:${recipientId}`).emit("notification:new", payload);
}

export async function notifyUser(input: NotifyInput) {
  // Never notify yourself about your own action (liking your own post,
  // etc.) -- every call site already mostly guards this, but centralizing
  // it here means a future trigger can't forget to.
  if (input.actorId && input.actorId === input.recipientId) return null;

  const prefs = await prisma.user.findUnique({
    where: { id: input.recipientId },
    select: {
      id: true,
      pushNotifications: true,
      notifyLikesReactions: true,
      notifyCommentsReplies: true,
      notifyMentions: true,
      notifyCommunityActivity: true,
      notifyNewsAnnouncements: true,
      notifyMeetingReminders: true,
      notifyEventReminders: true,
    },
  });
  if (!prefs || !allowed(input.type, prefs)) return null;

  const notification = await prisma.notification.create({
    data: {
      recipientId: input.recipientId,
      type: input.type,
      message: input.message,
      actorId: input.actorId ?? null,
      link: input.link ?? null,
    },
  });

  emit(input.recipientId, {
    id: notification.id,
    type: notification.type,
    message: notification.message,
    actorId: notification.actorId,
    link: notification.link,
    read: notification.read,
    createdAt: notification.createdAt.toISOString(),
  });

  return notification;
}

// Same notification fanned out to many people at once (a broadcast, a
// department-wide event, a group's leaders) -- one createMany for the DB
// write, then an individual emit per recipient since Socket.io rooms are
// per-user, not batchable.
export async function notifyUsers(
  recipientIds: string[],
  input: Omit<NotifyInput, "recipientId">
) {
  const candidates = Array.from(new Set(recipientIds)).filter((id) => id !== input.actorId);
  if (candidates.length === 0) return;

  const prefRows = await prisma.user.findMany({
    where: { id: { in: candidates } },
    select: {
      id: true,
      pushNotifications: true,
      notifyLikesReactions: true,
      notifyCommentsReplies: true,
      notifyMentions: true,
      notifyCommunityActivity: true,
      notifyNewsAnnouncements: true,
      notifyMeetingReminders: true,
      notifyEventReminders: true,
    },
  });
  const targets = prefRows.filter((p) => allowed(input.type, p)).map((p) => p.id);
  if (targets.length === 0) return;

  await prisma.notification.createMany({
    data: targets.map((recipientId) => ({
      recipientId,
      type: input.type,
      message: input.message,
      actorId: input.actorId ?? null,
      link: input.link ?? null,
    })),
  });

  // createMany doesn't return the created rows, and we need per-row ids
  // for the client to dedupe -- cheap enough to look them up by
  // (recipientId, createdAt) window right after, given this only runs for
  // occasional broadcasts, not hot-path traffic.
  const rows = await prisma.notification.findMany({
    where: { recipientId: { in: targets }, type: input.type, message: input.message },
    orderBy: { createdAt: "desc" },
    take: targets.length,
  });

  for (const row of rows) {
    emit(row.recipientId, {
      id: row.id,
      type: row.type,
      message: row.message,
      actorId: row.actorId,
      link: row.link,
      read: row.read,
      createdAt: row.createdAt.toISOString(),
    });
  }
}
