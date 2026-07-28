import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getIO } from "@/lib/socketServer";
import { asArray } from "@/lib/courseHelpers";

function generateCertificateNumber(prefix: string | null, courseId: string) {
  const p = (prefix || "KGC").toUpperCase();
  const suffix = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${p}-${courseId.slice(-4).toUpperCase()}-${suffix}${rand}`;
}

// Self-reported completion -- toggling marks/unmarks a course as done for
// the signed-in employee. No quiz scoring engine, just an honesty-based
// checkbox, same as before -- what's new is: prerequisites are enforced
// before you're allowed to mark complete, and a certificate is issued
// automatically (once, permanently) if the course has one configured.
export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;

  const course = await prisma.course.findUnique({ where: { id: params.id } });
  if (!course) {
    return NextResponse.json({ error: "Course not found" }, { status: 404 });
  }

  const existing = await prisma.courseCompletion.findUnique({
    where: { courseId_userId: { courseId: params.id, userId } },
  });

  if (existing) {
    await prisma.courseCompletion.delete({ where: { id: existing.id } });
    return NextResponse.json({ completed: false });
  }

  // Prerequisites -- every course in prerequisiteCourseIds must already
  // be completed by this person before this one can be marked done.
  const prereqIds = asArray<string>(course.prerequisiteCourseIds);
  if (prereqIds.length) {
    const [prereqCourses, myCompletions] = await Promise.all([
      prisma.course.findMany({ where: { id: { in: prereqIds } }, select: { id: true, title: true } }),
      prisma.courseCompletion.findMany({
        where: { userId, courseId: { in: prereqIds } },
        select: { courseId: true },
      }),
    ]);
    const doneIds = new Set(myCompletions.map((c) => c.courseId));
    const missing = prereqCourses.filter((c) => !doneIds.has(c.id));
    if (missing.length) {
      return NextResponse.json(
        {
          error: `Complete ${missing.map((c) => c.title).join(", ")} first before this course.`,
        },
        { status: 400 }
      );
    }
  }

  await prisma.courseCompletion.create({ data: { courseId: params.id, userId } });

  // Completing a course you never formally "joined" (e.g. via the
  // complete button right on the Training list, without opening the
  // detail page first) should still register as having started it --
  // otherwise the creator's progress view would show a completion with
  // no matching "joined" row.
  if (userId !== course.createdById) {
    await prisma.courseProgress.upsert({
      where: { courseId_userId: { courseId: params.id, userId } },
      update: {},
      create: { courseId: params.id, userId },
    });
  }

  let certificate = null;
  if (course.issueCertificate) {
    certificate = await prisma.courseCertificate.upsert({
      where: { courseId_userId: { courseId: params.id, userId } },
      update: {},
      create: {
        courseId: params.id,
        userId,
        certificateNumber: generateCertificateNumber(course.certificateNumberPrefix, params.id),
      },
    });
  }

  if (course.remindAfterCompletion) {
    const me = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, supervisorId: true } });
    if (me?.supervisorId) {
      const message = `${me.name} completed the course: ${course.title}`;
      await prisma.notification.create({
        data: { recipientId: me.supervisorId, type: "course", message },
      });
      getIO()?.to(`user:${me.supervisorId}`).emit("notification:new", {
        id: `${params.id}-complete-${userId}`,
        type: "course",
        message,
        read: false,
        createdAt: new Date().toISOString(),
      });
    }
  }

  return NextResponse.json({ completed: true, certificate });
}
