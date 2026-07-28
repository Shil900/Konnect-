import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireMeetingHostOrCohost, sendMeetingControlSignal, logMeetingAction } from "@/lib/meetingHelpers";
import { notifyUser } from "@/lib/notify";

const ACTIONS = [
  "lock",
  "unlock",
  "end",
  "mute-all",
  "admit",
  "remove",
  "assign-cohost",
  "revoke-cohost",
  "stop-share",
];

// One endpoint for every host/co-host moderation action -- lock/unlock,
// end-for-everyone, mute-everyone, admit-from-waiting-room, remove a
// participant, assign/revoke co-host, and force-stop someone's screen
// share. Authorization (host-only vs. host-or-cohost) is centralized in
// requireMeetingHostOrCohost so it can't drift between actions.
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;

  const body = await req.json().catch(() => ({}));
  const action = String(body.action ?? "");
  const targetUserId: string | undefined = body.targetUserId;

  if (!ACTIONS.includes(action)) {
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  }

  const auth = await requireMeetingHostOrCohost(params.id, userId, action);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: 403 });
  }
  const { meeting } = auth;

  switch (action) {
    case "lock":
    case "unlock": {
      await prisma.meeting.update({ where: { id: meeting.id }, data: { locked: action === "lock" } });
      await sendMeetingControlSignal(meeting.id, userId, null, action);
      await logMeetingAction(meeting.id, userId, action);
      break;
    }
    case "end": {
      await prisma.meeting.update({ where: { id: meeting.id }, data: { endedAt: new Date() } });
      await sendMeetingControlSignal(meeting.id, userId, null, "end");
      await logMeetingAction(meeting.id, userId, "end");
      break;
    }
    case "mute-all": {
      await sendMeetingControlSignal(meeting.id, userId, null, "mute-all");
      await logMeetingAction(meeting.id, userId, "mute-all");
      break;
    }
    case "admit": {
      if (!targetUserId) return NextResponse.json({ error: "targetUserId is required" }, { status: 400 });
      const participant = await prisma.meetingParticipant.findFirst({
        where: { meetingId: meeting.id, userId: targetUserId, status: "waiting" },
        include: { user: true },
      });
      if (!participant) return NextResponse.json({ error: "That person isn't waiting" }, { status: 404 });
      await prisma.meetingParticipant.update({ where: { id: participant.id }, data: { status: "admitted" } });
      await prisma.meetingSignal.create({
        data: {
          meetingId: meeting.id,
          senderId: targetUserId,
          targetId: null,
          type: "join",
          payload: JSON.stringify({ name: participant.user.name, avatarInitials: participant.user.avatarInitials }),
        },
      });
      await logMeetingAction(meeting.id, userId, "admit", targetUserId);
      break;
    }
    case "remove": {
      if (!targetUserId) return NextResponse.json({ error: "targetUserId is required" }, { status: 400 });
      if (targetUserId === meeting.hostId) {
        return NextResponse.json({ error: "Can't remove the host." }, { status: 400 });
      }
      await prisma.meetingParticipant.updateMany({
        where: { meetingId: meeting.id, userId: targetUserId, leftAt: null },
        data: { status: "removed", leftAt: new Date() },
      });
      // A plain "leave" signal (as if targetUserId left on their own) so
      // everyone else's mesh drops that peer connection...
      await prisma.meetingSignal.create({
        data: { meetingId: meeting.id, senderId: targetUserId, targetId: null, type: "leave", payload: "{}" },
      });
      // ...plus a targeted control signal telling that specific person's
      // own client to actually exit the call.
      await sendMeetingControlSignal(meeting.id, userId, targetUserId, "removed");
      await logMeetingAction(meeting.id, userId, "remove", targetUserId);
      break;
    }
    case "assign-cohost":
    case "revoke-cohost": {
      if (!targetUserId) return NextResponse.json({ error: "targetUserId is required" }, { status: 400 });
      await prisma.meetingParticipant.updateMany({
        where: { meetingId: meeting.id, userId: targetUserId },
        data: { role: action === "assign-cohost" ? "cohost" : "participant" },
      });
      await sendMeetingControlSignal(meeting.id, userId, null, "cohost-changed", {
        targetUserId,
        isCohost: action === "assign-cohost",
      });
      await logMeetingAction(meeting.id, userId, action, targetUserId);
      await notifyUser({
        recipientId: targetUserId,
        actorId: userId,
        type: "meeting",
        message:
          action === "assign-cohost"
            ? `You were made a co-host of ${meeting.title || "a meeting"}`
            : `Your co-host role in ${meeting.title || "a meeting"} was removed`,
        link: `/meetings/${meeting.roomCode}`,
      });
      break;
    }
    case "stop-share": {
      if (!targetUserId) return NextResponse.json({ error: "targetUserId is required" }, { status: 400 });
      await sendMeetingControlSignal(meeting.id, userId, targetUserId, "stop-screen-share");
      await logMeetingAction(meeting.id, userId, "stop-share", targetUserId);
      break;
    }
  }

  return NextResponse.json({ ok: true });
}
