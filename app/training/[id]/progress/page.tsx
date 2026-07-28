import { getServerSession } from "next-auth";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";
import Avatar from "@/components/Avatar";

function formatDateTime(d: Date) {
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

// Admin-only view for whoever created a course (or any admin) to see
// exactly who has joined, who's finished, and who's still in progress --
// "joined" comes from CourseProgress (created the first time someone
// opens the course, or completes it directly from the Training list),
// "completed" from CourseCompletion. Someone who's joined but has no
// completion row is, by definition, still in progress.
export default async function CourseProgressPage({ params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");
  const userId = (session.user as any).id as string;

  const me = await prisma.user.findUnique({ where: { id: userId }, select: { isAdmin: true } });
  if (!me?.isAdmin) redirect("/training");

  const course = await prisma.course.findUnique({
    where: { id: params.id },
    include: {
      progress: { include: { user: true } },
      completions: { include: { user: true } },
      certificates: true,
      createdBy: true,
    },
  });
  if (!course) notFound();

  const completionByUser = new Map(course.completions.map((c) => [c.userId, c]));
  const certificateByUser = new Map(course.certificates.map((c) => [c.userId, c]));

  // Union of progress rows and completion rows -- covers any completion
  // recorded before this feature existed and never got a matching
  // "joined" row backfilled.
  const participantIds = new Set<string>([
    ...course.progress.map((p) => p.userId),
    ...course.completions.map((c) => c.userId),
  ]);

  const rows = Array.from(participantIds).map((uid) => {
    const progress = course.progress.find((p) => p.userId === uid);
    const completion = completionByUser.get(uid);
    const certificate = certificateByUser.get(uid);
    const user = progress?.user ?? completion?.user;
    return {
      user,
      startedAt: progress?.startedAt ?? completion?.completedAt ?? null,
      completedAt: completion?.completedAt ?? null,
      certificateNumber: certificate?.certificateNumber ?? null,
    };
  });

  rows.sort((a, b) => {
    if (!!a.completedAt !== !!b.completedAt) return a.completedAt ? -1 : 1;
    const aTime = (a.completedAt ?? a.startedAt)?.getTime() ?? 0;
    const bTime = (b.completedAt ?? b.startedAt)?.getTime() ?? 0;
    return bTime - aTime;
  });

  const joinedCount = rows.length;
  const completedCount = rows.filter((r) => r.completedAt).length;
  const completionRate = joinedCount ? Math.round((completedCount / joinedCount) * 100) : 0;

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 max-w-2xl flex flex-col gap-4">
        <Link href={`/training/${course.id}`} className="text-xs text-accent hover:underline self-start">
          ← Back to course
        </Link>

        <div className="bg-white border border-gray-200 rounded-2xl p-5">
          <p className="text-xs text-gray-400 mb-0.5">Progress for</p>
          <h1 className="text-lg font-semibold mb-4">{course.title}</h1>
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-gray-50 rounded-xl p-3 text-center">
              <p className="text-xl font-semibold">{joinedCount}</p>
              <p className="text-xs text-gray-400">Joined</p>
            </div>
            <div className="bg-emerald-50 rounded-xl p-3 text-center">
              <p className="text-xl font-semibold text-emerald-700">{completedCount}</p>
              <p className="text-xs text-gray-400">Completed</p>
            </div>
            <div className="bg-purple-50 rounded-xl p-3 text-center">
              <p className="text-xl font-semibold text-[#3B2E8C]">{completionRate}%</p>
              <p className="text-xs text-gray-400">Completion rate</p>
            </div>
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl p-5">
          <p className="text-sm font-semibold mb-3">Participants</p>
          {rows.length === 0 && <p className="text-sm text-gray-400">No one has started this course yet.</p>}
          <div className="flex flex-col gap-1">
            {rows.map(
              (r) =>
                r.user && (
                  <div key={r.user.id} className="flex items-center gap-3 py-2 border-b border-gray-50 last:border-0">
                    <Avatar url={r.user.avatarUrl} initials={r.user.avatarInitials} size={36} textSize="text-xs" />
                    <div className="min-w-0 flex-1">
                      <Link href={`/profile/${r.user.id}`} className="text-sm font-medium hover:underline">
                        {r.user.name}
                      </Link>
                      <p className="text-xs text-gray-400">
                        {r.user.team ?? ""}
                        {r.startedAt ? ` · joined ${formatDateTime(r.startedAt)}` : ""}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      {r.completedAt ? (
                        <span className="text-xs font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                          ✓ Completed {formatDateTime(r.completedAt)}
                        </span>
                      ) : (
                        <span className="text-xs font-medium text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
                          In progress
                        </span>
                      )}
                      {r.certificateNumber && (
                        <Link
                          href={`/certify/${r.certificateNumber}`}
                          className="block text-xs text-accent hover:underline mt-0.5"
                        >
                          Certificate →
                        </Link>
                      )}
                    </div>
                  </div>
                )
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
