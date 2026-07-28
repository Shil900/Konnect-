import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";
import Avatar from "@/components/Avatar";
import CourseCompleteButton from "@/components/CourseCompleteButton";
import { asArray, enrollmentLabel } from "@/lib/courseHelpers";

function formatDuration(hours: number | null, mins: number | null, legacyMins: number | null) {
  if (hours || mins) {
    const parts = [];
    if (hours) parts.push(`${hours}h`);
    if (mins) parts.push(`${mins}m`);
    return parts.join(" ");
  }
  if (legacyMins) return `${legacyMins} min`;
  return null;
}

export default async function TrainingPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");
  const userId = (session.user as any).id as string;

  const [me, myGroups, myReportsCount, courses] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { isAdmin: true } }),
    prisma.groupMember.findMany({ where: { userId }, select: { groupId: true } }),
    prisma.user.count({ where: { supervisorId: userId } }),
    prisma.course.findMany({
      orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
      include: {
        completions: true,
        certificates: true,
        createdBy: true,
        instructor: true,
      },
    }),
  ]);

  const myGroupIds = new Set(myGroups.map((g) => g.groupId));
  const iAmManager = myReportsCount > 0;

  function canSee(course: (typeof courses)[number]) {
    if (me?.isAdmin) return true;
    if (course.status !== "published") return false;
    const scope = course.enrollmentScope ?? "everyone";
    if (scope === "managers") return iAmManager;
    if (scope === "departments" || scope === "stations" || scope === "teams") {
      const ids = asArray<string>(course.enrollmentGroupIds);
      return ids.length === 0 || ids.some((id) => myGroupIds.has(id));
    }
    return true; // everyone | trainees (not yet enforced)
  }

  const visibleCourses = courses.filter(canSee);
  const myCompletedCount = visibleCourses.filter((c) => c.completions.some((x) => x.userId === userId)).length;

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 max-w-2xl">
        <div className="flex items-center justify-between mb-1">
          <div>
            <h1 className="text-lg font-semibold">Training &amp; e-learning</h1>
            <p className="text-xs text-gray-400">
              {visibleCourses.length > 0
                ? `You've completed ${myCompletedCount} of ${visibleCourses.length} courses`
                : "Safety, compliance, and skills courses"}
            </p>
          </div>
          {me?.isAdmin && (
            <Link
              href="/training/new"
              className="bg-gradient-to-br from-[#3B2E8C] to-[#F2941D] text-white rounded-full px-4 py-2 text-sm font-semibold hover:opacity-90 transition-opacity shrink-0"
            >
              Add course
            </Link>
          )}
        </div>

        <div className="flex flex-col gap-2 mt-4">
          {visibleCourses.length === 0 && (
            <p className="text-sm text-gray-400">No courses published yet.</p>
          )}
          {visibleCourses.map((course) => {
            const mine = course.completions.some((c) => c.userId === userId);
            const myCertificate = course.certificates.find((c) => c.userId === userId);
            const duration = formatDuration(course.durationHours, course.durationMins, null);
            return (
              <div key={course.id} className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
                {course.thumbnailUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={course.thumbnailUrl} alt="" className="w-full h-32 object-cover" />
                )}
                <div className="p-4">
                  <div className="flex items-start justify-between gap-3 mb-1">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
                        <Link href={`/training/${course.id}`} className="font-semibold text-[15px] hover:underline">
                          {course.title}
                        </Link>
                        {course.featured && (
                          <span className="text-xs px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-700 font-medium">★ Featured</span>
                        )}
                        {me?.isAdmin && course.status !== "published" && (
                          <span className="text-xs px-1.5 py-0.5 rounded-full bg-gray-100 text-gray-500 font-medium capitalize">
                            {course.status}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-400 flex items-center gap-1 flex-wrap">
                        {course.category ?? "General"}
                        {course.skillLevel ? ` · ${course.skillLevel}` : ""}
                        {duration ? ` · ${duration}` : ""}
                        {course.lessonsCount ? ` · ${course.lessonsCount} lessons` : ""}
                      </p>
                    </div>
                    <span className="text-xs text-gray-400 shrink-0">{course.completions.length} completed</span>
                  </div>

                  <p className="text-sm text-gray-600 mb-2 whitespace-pre-wrap">
                    {course.shortDescription || course.description}
                  </p>

                  <div className="flex items-center gap-2 flex-wrap mb-3">
                    {course.enrollmentScope && course.enrollmentScope !== "everyone" && (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-purple-50 text-purple-700">
                        {enrollmentLabel(course.enrollmentScope)}
                      </span>
                    )}
                    {course.issueCertificate && (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-teal-50 text-teal-700">🎓 Certificate</span>
                    )}
                    {course.instructor && (
                      <span className="flex items-center gap-1.5 text-xs text-gray-500">
                        <Avatar url={course.instructor.avatarUrl} initials={course.instructor.avatarInitials} size={18} textSize="text-[9px]" />
                        {course.instructor.name}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Link href={`/training/${course.id}`} className="text-xs text-accent hover:underline font-medium">
                        View course →
                      </Link>
                      {course.contentUrl && !course.thumbnailUrl && (
                        <a href={course.contentUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-accent hover:underline font-medium">
                          Open material
                        </a>
                      )}
                      {me?.isAdmin && (
                        <Link href={`/training/${course.id}/progress`} className="text-xs text-gray-400 hover:underline font-medium">
                          Progress →
                        </Link>
                      )}
                    </div>
                    <CourseCompleteButton
                      courseId={course.id}
                      initialCompleted={mine}
                      initialCertificateNumber={myCertificate?.certificateNumber ?? null}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}
