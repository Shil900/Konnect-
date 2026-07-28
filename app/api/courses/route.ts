import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getIO } from "@/lib/socketServer";
import { resolveCourseAudienceIds } from "@/lib/courseAudience";

function toDateOrNull(value: unknown): Date | null {
  if (!value) return null;
  const d = new Date(value as string);
  return Number.isNaN(d.getTime()) ? null : d;
}

function toIntOrNull(value: unknown): number | null {
  const n = parseInt(String(value ?? ""), 10);
  return Number.isFinite(n) ? n : null;
}

function toStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v) => typeof v === "string") : [];
}

// Only admins/HR publish training content -- same admin-only pattern as
// circulars, since a course here is meant to be official curriculum, not
// a personal how-to post (which would just be a regular feed Post).
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;
  const me = await prisma.user.findUnique({ where: { id: userId }, select: { isAdmin: true } });
  if (!me?.isAdmin) {
    return NextResponse.json({ error: "Only admins can publish training courses" }, { status: 403 });
  }

  const body = await req.json();
  const title = (body.title ?? "").trim();
  const description = (body.description ?? "").trim();
  if (!title || !description) {
    return NextResponse.json({ error: "Title and detailed overview are required" }, { status: 400 });
  }
  // Admin-only route, so this is lower risk than the open-to-everyone
  // posts/articles/documents routes -- still worth a sanity cap given how
  // many free-text fields this form has.
  if (title.length > 200) {
    return NextResponse.json({ error: "Title is too long (max 200 characters)." }, { status: 400 });
  }
  if (description.length > 20000) {
    return NextResponse.json({ error: "Overview is too long (max 20,000 characters)." }, { status: 400 });
  }

  const status = ["draft", "published", "archived"].includes(body.status) ? body.status : "draft";

  const course = await prisma.course.create({
    data: {
      title,
      description,
      shortDescription: (body.shortDescription ?? "").trim() || null,
      category: body.category || null,
      department: body.department || null,
      skillLevel: body.skillLevel || null,
      language: body.language || "English",
      contentUrl: body.contentUrl || null,
      durationMins: toIntOrNull(body.durationMins),
      durationHours: toIntOrNull(body.durationHours),
      lessonsCount: toIntOrNull(body.lessonsCount),
      createdById: userId,

      thumbnailUrl: body.thumbnailUrl || null,
      bannerUrl: body.bannerUrl || null,

      instructorId: body.instructorId || null,
      instructorBio: body.instructorBio || null,
      instructorDept: body.instructorDept || null,
      instructorEmail: body.instructorEmail || null,
      instructorPhotoUrl: body.instructorPhotoUrl || null,

      modules: JSON.stringify(Array.isArray(body.modules) ? body.modules : []),
      learningMaterials: JSON.stringify(Array.isArray(body.learningMaterials) ? body.learningMaterials : []),

      enrollmentScope: body.enrollmentScope || "everyone",
      enrollmentGroupIds: JSON.stringify(toStringArray(body.enrollmentGroupIds)),

      prerequisiteCourseIds: JSON.stringify(toStringArray(body.prerequisiteCourseIds)),

      availableFrom: toDateOrNull(body.availableFrom),
      enrollmentDeadline: toDateOrNull(body.enrollmentDeadline),
      expiryDate: toDateOrNull(body.expiryDate),
      liveSessionAt: toDateOrNull(body.liveSessionAt),

      assessments: JSON.stringify(Array.isArray(body.assessments) ? body.assessments : []),

      issueCertificate: !!body.issueCertificate,
      certificateName: body.certificateName || null,
      certificateTemplate: body.certificateTemplate || null,
      certificateDigitalSignature: !!body.certificateDigitalSignature,
      certificateQrVerification: !!body.certificateQrVerification,
      certificateNumberPrefix: body.certificateNumberPrefix || null,

      notifyEmployees: body.notifyEmployees ?? true,
      notifyManagers: !!body.notifyManagers,
      notifyDeptHeads: !!body.notifyDeptHeads,
      remindBeforeDeadline: !!body.remindBeforeDeadline,
      remindBeforeLive: !!body.remindBeforeLive,
      remindAfterCompletion: !!body.remindAfterCompletion,

      discussionBoard: body.discussionBoard ?? true,
      askInstructor: body.askInstructor ?? true,
      commentsEnabled: body.commentsEnabled ?? true,
      questionsEnabled: body.questionsEnabled ?? true,

      resourcesAttached: JSON.stringify(Array.isArray(body.resourcesAttached) ? body.resourcesAttached : []),

      status,
      featured: !!body.featured,
      allowDownloads: body.allowDownloads ?? true,
      mobileFriendly: body.mobileFriendly ?? true,
      printableNotes: !!body.printableNotes,
    },
    include: { completions: true, instructor: true, createdBy: true },
  });

  // Only a published course notifies anyone -- a draft is exactly that,
  // not ready for employees to see yet.
  if (status === "published" && (course.notifyEmployees || course.notifyManagers || course.notifyDeptHeads)) {
    const audienceIds = await resolveCourseAudienceIds(course);
    const eligible = (
      audienceIds ??
      (await prisma.user.findMany({ select: { id: true } })).map((u) => u.id)
    ).filter((id) => id !== userId);

    const recipients = new Set<string>();
    if (course.notifyEmployees) {
      eligible.forEach((id) => recipients.add(id));
    }
    if (course.notifyManagers || course.notifyDeptHeads) {
      const managers = await prisma.user.findMany({
        where: { id: { in: eligible }, reports: { some: {} } },
        select: { id: true },
      });
      managers.forEach((m) => recipients.add(m.id));
    }

    if (recipients.size) {
      const message = `New training course published: ${title}`;
      await prisma.notification.createMany({
        data: Array.from(recipients).map((recipientId) => ({
          recipientId,
          type: "course",
          message,
        })),
      });
      const io = getIO();
      if (io) {
        for (const recipientId of recipients) {
          io.to(`user:${recipientId}`).emit("notification:new", {
            id: `${course.id}-notify-${recipientId}`,
            type: "course",
            message,
            read: false,
            createdAt: course.createdAt.toISOString(),
          });
        }
      }
    }
  }

  return NextResponse.json(course, { status: 201 });
}
