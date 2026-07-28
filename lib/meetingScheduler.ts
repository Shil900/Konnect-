import { prisma } from "@/lib/prisma";
import { getIO } from "@/lib/socketServer";

// "Starts in 15 minutes" reminders. This app runs as one long-lived Node
// process (server.ts), not serverless functions, so a plain in-memory
// setTimeout genuinely works here -- no external job queue needed.
// scheduleReminder() below is the fast path (fires exactly on time for
// whatever this process created); sweepDueReminders() is a periodic
// safety net in case the process restarted and lost its in-memory timers
// (server.ts calls it every minute) -- it just catches anything within
// the reminder window that reminderSentAt hasn't been set for yet.

const REMINDER_LEAD_MS = 15 * 60 * 1000;
const scheduledTimers = new Set<string>();

async function fireReminder(meetingId: string) {
  const meeting = await prisma.meeting.findUnique({
    where: { id: meetingId },
    include: {
      host: { select: { name: true } },
      invites: { select: { userId: true } },
      participants: { select: { userId: true } },
    },
  });
  // Already reminded (e.g. the safety sweep beat the timer to it), or the
  // meeting was cancelled/already happened -- nothing to do.
  if (!meeting || meeting.reminderSentAt || meeting.endedAt) return;

  const recipientIds = Array.from(
    new Set([
      ...meeting.invites.map((i) => i.userId),
      ...meeting.participants.map((p) => p.userId),
      meeting.hostId,
    ])
  );
  if (recipientIds.length === 0) return;

  const label = meeting.title || `Meeting ${meeting.roomCode}`;
  const message = `"${label}" starts in 15 minutes`;

  await prisma.notification.createMany({
    data: recipientIds.map((recipientId) => ({ recipientId, type: "meeting", message })),
  });
  await prisma.meeting.update({ where: { id: meeting.id }, data: { reminderSentAt: new Date() } });

  const io = getIO();
  if (io) {
    for (const recipientId of recipientIds) {
      io.to(`user:${recipientId}`).emit("notification:new", {
        id: `${meeting.id}-reminder-${recipientId}`,
        type: "meeting",
        message,
        read: false,
        createdAt: new Date().toISOString(),
      });
    }
  }
}

// Called right after a scheduled meeting is created (or rescheduled).
// Only actually arms a timer if the reminder moment is still ahead of us
// and not absurdly far out (setTimeout with a multi-day delay is fine in
// Node, but there's no point holding a timer for a meeting next quarter --
// the sweep will pick it up as it gets close).
export function scheduleReminder(meetingId: string, scheduledAt: Date | null) {
  if (!scheduledAt) return;
  const fireAt = scheduledAt.getTime() - REMINDER_LEAD_MS;
  const delay = fireAt - Date.now();
  if (delay <= 0 || delay > 24 * 60 * 60 * 1000) return; // let the sweep handle it
  if (scheduledTimers.has(meetingId)) return;
  scheduledTimers.add(meetingId);
  setTimeout(() => {
    scheduledTimers.delete(meetingId);
    fireReminder(meetingId).catch((err) => console.error("Meeting reminder failed:", err));
  }, delay);
}

// Safety net -- run on an interval from server.ts. Catches meetings whose
// reminder window has arrived but that never got an in-memory timer
// (process restarted, or the meeting was scheduled with a lead time
// longer than this file bothers holding a raw timer for).
export async function sweepDueReminders() {
  const now = Date.now();
  const windowStart = new Date(now);
  const windowEnd = new Date(now + REMINDER_LEAD_MS);
  const due = await prisma.meeting.findMany({
    where: {
      reminderSentAt: null,
      endedAt: null,
      scheduledAt: { gte: windowStart, lte: windowEnd },
    },
    select: { id: true },
  });
  for (const m of due) {
    await fireReminder(m.id).catch((err) => console.error("Meeting reminder sweep failed:", err));
  }
}
