import { getServerSession } from "next-auth";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";
import Avatar from "@/components/Avatar";
import CourseCompleteButton from "@/components/CourseCompleteButton";
import { userCanSeeCourse } from "@/lib/courseAudience";
import {
  asArray,
  materialLabel,
  resourceLabel,
  assessmentLabel,
  enrollmentLabel,
  type CourseModule,
  type CourseMaterial,
  type CourseAssessment,
  type CourseResource,
} from "@/lib/courseHelpers";

function formatDate(d: Date | null) {
  if (!d) return null;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function MaterialLink({ m }: { m: CourseMaterial }) {
  if (!m.url) return null;
  return (
    <a
      href={m.url}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-2 border border-gray-100 rounded-lg px-3 py-2 hover:bg-gray-50 transition-colors"
    >
      <span className="text-xs px-1.5 py-0.5 rounded bg-gray-100 text-gray-600 shrink-0">{materialLabel(m.type)}</span>
      <span className="text-sm truncate">{m.name || m.url}</span>
    </a>
  );
}

export default async function CourseDetailPage({ params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");
  const userId = (session.user as any).id as string;

  const [me, course] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { isAdmin: true } }),
    prisma.course.findUnique({
      where: { id: params.id },
      include: { completions: true, certificates: true, instructor: true, createdBy: true },
    }),
  ]);

  if (!course) notFound();
  if (!me?.isAdmin) {
    const canSee = await userCanSeeCourse(course, userId);
    if (!canSee || (course.status !== "published" && course.createdById !== userId)) redirect("/training");
  }

  // Mark this as "joined" for progress tracking -- skipped for the
  // course's own creator, so the uploader browsing their own course
  // doesn't inflate their own enrollment numbers.
  if (userId !== course.createdById) {
    await prisma.courseProgress.upsert({
      where: { courseId_userId: { courseId: course.id, userId } },
      update: {},
      create: { courseId: course.id, userId },
    });
  }

  const modules = asArray<CourseModule>(course.modules);
  const learningMaterials = asArray<CourseMaterial>(course.learningMaterials);
  const assessments = asArray<CourseAssessment>(course.assessments);
  const resources = asArray<CourseResource>(course.resourcesAttached);
  const prereqIds = asArray<string>(course.prerequisiteCourseIds);

  const prereqCourses = prereqIds.length
    ? await prisma.course.findMany({ where: { id: { in: prereqIds } }, select: { id: true, title: true } })
    : [];
  const myCompletedPrereqs = prereqIds.length
    ? new Set(
        (
          await prisma.courseCompletion.findMany({
            where: { userId, courseId: { in: prereqIds } },
            select: { courseId: true },
          })
        ).map((c) => c.courseId)
      )
    : new Set<string>();

  const mine = course.completions.some((c) => c.userId === userId);
  const myCertificate = course.certificates.find((c) => c.userId === userId);

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 max-w-2xl flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <Link href="/training" className="text-xs text-accent hover:underline">
            ← Back to Training
          </Link>
          {me?.isAdmin && (
            <Link href={`/training/${course.id}/progress`} className="text-xs text-accent hover:underline font-medium">
              View progress →
            </Link>
          )}
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
          {(course.bannerUrl || course.thumbnailUrl) && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={course.bannerUrl || course.thumbnailUrl || undefined} alt="" className="w-full h-44 object-cover" />
          )}
          <div className="p-5">
            <div className="flex items-center gap-1.5 flex-wrap mb-1">
              {course.category && <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">{course.category}</span>}
              {course.skillLevel && <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">{course.skillLevel}</span>}
              {course.department && <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">{course.department}</span>}
              {course.language && course.language !== "English" && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">{course.language}</span>
              )}
            </div>
            <h1 className="text-xl font-semibold mb-1">{course.title}</h1>
            {course.shortDescription && <p className="text-sm text-gray-500 mb-3">{course.shortDescription}</p>}
            <p className="text-sm text-gray-700 whitespace-pre-wrap mb-4">{course.description}</p>

            <div className="flex items-center justify-between">
              <p className="text-xs text-gray-400">
                {course.lessonsCount ? `${course.lessonsCount} lessons` : ""}
                {course.durationHours || course.durationMins
                  ? ` · ${course.durationHours ? `${course.durationHours}h ` : ""}${course.durationMins ? `${course.durationMins}m` : ""}`
                  : ""}
                {" · "}
                {course.completions.length} completed
              </p>
              <CourseCompleteButton
                courseId={course.id}
                initialCompleted={mine}
                initialCertificateNumber={myCertificate?.certificateNumber ?? null}
              />
            </div>
          </div>
        </div>

        {prereqCourses.length > 0 && (
          <div className="bg-white border border-gray-200 rounded-2xl p-5">
            <p className="text-sm font-semibold mb-2">Prerequisites</p>
            <div className="flex flex-col gap-1.5">
              {prereqCourses.map((p) => (
                <div key={p.id} className="flex items-center justify-between text-sm">
                  <Link href={`/training/${p.id}`} className="hover:underline">
                    {p.title}
                  </Link>
                  <span className={myCompletedPrereqs.has(p.id) ? "text-emerald-600 text-xs" : "text-gray-400 text-xs"}>
                    {myCompletedPrereqs.has(p.id) ? "✓ Completed" : "Not completed"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {course.instructor && (
          <div className="bg-white border border-gray-200 rounded-2xl p-5 flex items-center gap-3">
            <Avatar
              url={course.instructorPhotoUrl || course.instructor.avatarUrl}
              initials={course.instructor.avatarInitials}
              size={48}
              textSize="text-sm"
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold">{course.instructor.name}</p>
              <p className="text-xs text-gray-400">
                {course.instructorDept ?? course.instructor.team ?? ""}
                {course.instructorEmail ? ` · ${course.instructorEmail}` : ""}
              </p>
              {course.instructorBio && <p className="text-sm text-gray-600 mt-1">{course.instructorBio}</p>}
            </div>
          </div>
        )}

        {modules.length > 0 && (
          <div className="bg-white border border-gray-200 rounded-2xl p-5">
            <p className="text-sm font-semibold mb-3">Course Content</p>
            <div className="flex flex-col gap-3">
              {modules.map((m) => (
                <div key={m.id}>
                  <p className="text-sm font-medium mb-1.5">{m.title}</p>
                  <div className="flex flex-col gap-1.5">
                    {m.materials.map((mat, i) => (
                      <MaterialLink key={i} m={mat} />
                    ))}
                    {m.materials.length === 0 && <p className="text-xs text-gray-400">No materials yet.</p>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {learningMaterials.length > 0 && (
          <div className="bg-white border border-gray-200 rounded-2xl p-5">
            <p className="text-sm font-semibold mb-3">Learning Materials</p>
            <div className="flex flex-col gap-1.5">
              {learningMaterials.map((m, i) => (
                <MaterialLink key={i} m={m} />
              ))}
            </div>
          </div>
        )}

        {(course.availableFrom || course.enrollmentDeadline || course.expiryDate || course.liveSessionAt) && (
          <div className="bg-white border border-gray-200 rounded-2xl p-5">
            <p className="text-sm font-semibold mb-2">Schedule</p>
            <div className="flex flex-col gap-1 text-sm text-gray-600">
              {course.availableFrom && <p>Available from {formatDate(course.availableFrom)}</p>}
              {course.enrollmentDeadline && <p>Enrollment deadline {formatDate(course.enrollmentDeadline)}</p>}
              {course.expiryDate && <p>Expires {formatDate(course.expiryDate)}</p>}
              {course.liveSessionAt && (
                <p>
                  Live session {course.liveSessionAt.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
                </p>
              )}
            </div>
          </div>
        )}

        {assessments.length > 0 && (
          <div className="bg-white border border-gray-200 rounded-2xl p-5">
            <p className="text-sm font-semibold mb-2">Assessments</p>
            <div className="flex flex-col gap-2">
              {assessments.map((a) => (
                <div key={a.id} className="border border-gray-100 rounded-lg p-3">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs px-1.5 py-0.5 rounded bg-gray-100 text-gray-600">{assessmentLabel(a.type)}</span>
                    <p className="text-sm font-medium">{a.title || "Untitled"}</p>
                  </div>
                  <p className="text-xs text-gray-400">
                    {a.passingMark != null ? `Passing mark ${a.passingMark}%` : ""}
                    {a.attempts != null ? ` · ${a.attempts} attempt${a.attempts === 1 ? "" : "s"}` : ""}
                    {a.timeLimitMinutes ? ` · ${a.timeLimitMinutes} min` : ""}
                    {a.questions.length ? ` · ${a.questions.length} questions` : ""}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {resources.length > 0 && (
          <div className="bg-white border border-gray-200 rounded-2xl p-5">
            <p className="text-sm font-semibold mb-3">Resources</p>
            <div className="flex flex-col gap-1.5">
              {resources.map((r, i) => (
                <a
                  key={i}
                  href={r.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 border border-gray-100 rounded-lg px-3 py-2 hover:bg-gray-50 transition-colors"
                >
                  <span className="text-xs px-1.5 py-0.5 rounded bg-gray-100 text-gray-600 shrink-0">{resourceLabel(r.type)}</span>
                  <span className="text-sm truncate">{r.name || r.url}</span>
                </a>
              ))}
            </div>
          </div>
        )}

        {myCertificate && (
          <div className="bg-teal-50 border border-teal-100 rounded-2xl p-5 flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-teal-800">🎓 Certificate earned</p>
              <p className="text-xs text-teal-700 font-mono">{myCertificate.certificateNumber}</p>
            </div>
            <Link href={`/certify/${myCertificate.certificateNumber}`} className="text-xs text-teal-800 font-medium hover:underline">
              View →
            </Link>
          </div>
        )}

        {course.enrollmentScope && course.enrollmentScope !== "everyone" && (
          <p className="text-xs text-gray-400 text-center">Access: {enrollmentLabel(course.enrollmentScope)}</p>
        )}
      </main>
    </div>
  );
}
