import { getServerSession } from "next-auth";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getMeetingAttendance } from "@/lib/meetingAttendance";
import Nav from "@/components/Nav";

function formatDuration(minutes: number) {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

export default async function MeetingAttendancePage({
  params,
}: {
  params: { roomCode: string };
}) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");
  const userId = (session.user as any).id as string;

  const meeting = await prisma.meeting.findUnique({ where: { roomCode: params.roomCode } });
  if (!meeting) notFound();
  if (meeting.hostId !== userId) redirect("/meetings");

  const attendance = await getMeetingAttendance(meeting.id);
  const totalMinutes = attendance.reduce((sum, a) => sum + a.durationMinutes, 0);

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 max-w-2xl mx-auto py-6 px-4">
        <Link href="/meetings" className="text-xs text-accent hover:underline">
          ← Back to meetings
        </Link>
        <div className="flex items-center justify-between mt-2 mb-4 flex-wrap gap-2">
          <div>
            <h1 className="text-lg font-semibold">Attendance -- {meeting.title || `Meeting ${meeting.roomCode}`}</h1>
            <p className="text-xs text-gray-400">
              {attendance.length} {attendance.length === 1 ? "person" : "people"} attended
            </p>
          </div>
          <a
            href={`/api/meetings/${meeting.id}/attendance/export`}
            className="text-xs border border-gray-200 rounded-full px-3 py-1.5 hover:bg-gray-50 transition-colors"
          >
            Download CSV
          </a>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl divide-y divide-gray-100">
          {attendance.length === 0 && (
            <p className="text-sm text-gray-400 p-4">Nobody has joined this meeting yet.</p>
          )}
          {attendance.map((a) => (
            <div key={a.userId} className="flex items-center justify-between p-3 text-sm">
              <div>
                <p className="font-medium">{a.name}</p>
                {a.title && <p className="text-xs text-gray-400">{a.title}</p>}
              </div>
              <div className="text-right">
                <p className="font-semibold">{formatDuration(a.durationMinutes)}</p>
                <p className="text-xs text-gray-400">
                  {a.sessions.length > 1 ? `${a.sessions.length} sessions` : "1 session"}
                </p>
              </div>
            </div>
          ))}
        </div>

        {attendance.length > 0 && (
          <p className="text-xs text-gray-400 mt-3">Total attendee-time: {formatDuration(totalMinutes)}</p>
        )}
      </main>
    </div>
  );
}
