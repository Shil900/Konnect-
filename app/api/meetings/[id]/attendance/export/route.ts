import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getMeetingAttendance } from "@/lib/meetingAttendance";

function csvEscape(value: string) {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const userId = (session.user as any).id as string;

  const meeting = await prisma.meeting.findUnique({ where: { id: params.id } });
  if (!meeting) return NextResponse.json({ error: "Meeting not found" }, { status: 404 });
  if (meeting.hostId !== userId) {
    return NextResponse.json({ error: "Only the host can export attendance." }, { status: 403 });
  }

  const attendance = await getMeetingAttendance(params.id);
  const header = ["Name", "Title", "First joined", "Last left", "Duration (minutes)"];
  const lines = [header.join(",")];
  for (const a of attendance) {
    lines.push(
      [
        csvEscape(a.name),
        csvEscape(a.title || ""),
        csvEscape(a.firstJoin.toISOString()),
        csvEscape(a.lastLeft ? a.lastLeft.toISOString() : "still in meeting"),
        String(a.durationMinutes),
      ].join(",")
    );
  }

  const filename = `attendance-${meeting.roomCode}.csv`;
  return new NextResponse(lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
