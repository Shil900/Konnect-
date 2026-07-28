import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  uniqueRoomCode,
  generateOccurrences,
  resolveInviteUserIds,
  inviteUsersToMeeting,
} from "@/lib/meetingHelpers";
import { scheduleReminder } from "@/lib/meetingScheduler";

// Meetings the signed-in user hosted, has joined, or has been invited to
// (even if they haven't joined yet -- a scheduled meeting they RSVP'd to
// but haven't started should still show up), most recent first.
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;

  const meetings = await prisma.meeting.findMany({
    where: {
      OR: [
        { hostId: userId },
        { participants: { some: { userId } } },
        { invites: { some: { userId } } },
      ],
    },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      host: true,
      participants: { where: { leftAt: null }, include: { user: true } },
      invites: true,
    },
  });

  return NextResponse.json(meetings);
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;
  const me = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, isAdmin: true } });

  const body = await req.json().catch(() => ({}));
  const title = ((body.title ?? "") as string).trim();
  const scheduledAt: Date | null = body.scheduledAt ? new Date(body.scheduledAt) : null;
  const password = ((body.password ?? "") as string).trim() || null;
  const waitingRoomEnabled = Boolean(body.waitingRoomEnabled);
  const recurrence: string = body.recurrence ? String(body.recurrence) : "";
  const recurrenceCount = Math.min(Math.max(Number(body.recurrenceCount) || 1, 1), 52);
  const requestedScope: string | null =
    body.inviteScope === "everyone" ? "everyone" : body.inviteScope === "group" ? "group" : body.inviteScope === "specific" ? "specific" : null;
  const inviteGroupId: string | null = body.inviteGroupId || null;
  const inviteUserIds: string[] = Array.isArray(body.inviteUserIds) ? body.inviteUserIds : [];

  // "Invite everyone" is admin-only -- re-checked here regardless of what
  // the client claims, same pattern as the circular-post admin check in
  // /api/posts. A non-admin sending this scope just gets no invites at
  // all rather than a hard error, since it's not something the form ever
  // lets a non-admin select in the first place.
  const inviteScope = requestedScope === "everyone" && !me?.isAdmin ? null : requestedScope;

  if (recurrence && !scheduledAt) {
    return NextResponse.json(
      { error: "A recurring meeting needs a start date/time." },
      { status: 400 }
    );
  }

  // One-off (instant or single scheduled) vs. a series of real Meeting
  // rows sharing a seriesId -- see lib/meetingHelpers.generateOccurrences.
  const occurrences = scheduledAt && recurrence
    ? generateOccurrences(scheduledAt, recurrence, null, recurrenceCount)
    : [scheduledAt ?? new Date()];

  const createdMeetings = [];
  let seriesId: string | null = null;

  for (const occurrenceAt of occurrences) {
    const roomCode = await uniqueRoomCode();
    const isInstant = !scheduledAt;

    const meeting = await prisma.meeting.create({
      data: {
        roomCode,
        title: title || null,
        hostId: userId,
        password,
        waitingRoomEnabled,
        scheduledAt: isInstant ? null : occurrenceAt,
        recurrence: recurrence || null,
        seriesId,
        inviteScope,
        inviteGroupId: inviteScope === "group" ? inviteGroupId : null,
        // The host is dropped straight into an instant meeting, so give
        // them a participant row immediately; for a scheduled meeting
        // they join later like everyone else.
        participants: isInstant ? { create: [{ userId, role: "host" }] } : undefined,
      },
    });
    if (!seriesId) seriesId = meeting.id;
    createdMeetings.push(meeting);
  }

  // Invite + notify (+ best-effort email) once, for the whole series --
  // pointing at the first occurrence's link, since that's the one on the
  // meetings list a recipient would click into first.
  const targetUserIds = await resolveInviteUserIds({ inviteScope, inviteUserIds, inviteGroupId });
  const first = createdMeetings[0];
  if (targetUserIds.length > 0 && first) {
    await inviteUsersToMeeting(first.id, targetUserIds, {
      title: title || `Meeting ${first.roomCode}`,
      hostName: me?.name ?? "Someone",
      roomCode: first.roomCode,
      scheduledAt: first.scheduledAt,
    });
  }

  for (const meeting of createdMeetings) {
    if (meeting.scheduledAt) scheduleReminder(meeting.id, meeting.scheduledAt);
  }

  return NextResponse.json(first, { status: 201 });
}
