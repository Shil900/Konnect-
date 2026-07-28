import { prisma } from "@/lib/prisma";
import { asArray } from "@/lib/courseHelpers";

// Resolves which user ids can see/enroll in a course, based on its
// enrollmentScope. Mirrors the same audience logic used both to filter
// the Training page's course list and to target course-published
// notifications, so "who can see it" and "who gets notified" never
// drift apart.
//
// Returns null for "everyone" (the common case) so callers don't need to
// fetch the whole user table just to find out a course is unrestricted.
export async function resolveCourseAudienceIds(course: {
  enrollmentScope: string | null;
  enrollmentGroupIds: unknown;
}): Promise<string[] | null> {
  const scope = course.enrollmentScope ?? "everyone";
  if (scope === "everyone") return null;

  if (scope === "managers") {
    const managers = await prisma.user.findMany({
      where: { reports: { some: {} } },
      select: { id: true },
    });
    return managers.map((u) => u.id);
  }

  if (scope === "departments" || scope === "stations" || scope === "teams") {
    const groupIds = asArray<string>(course.enrollmentGroupIds);
    if (groupIds.length === 0) return [];
    const members = await prisma.groupMember.findMany({
      where: { groupId: { in: groupIds } },
      select: { userId: true },
    });
    return Array.from(new Set(members.map((m) => m.userId)));
  }

  // "trainees" -- there's no dedicated graduate-trainee flag on User yet,
  // so this scope is captured and displayed but not enforced; treat it as
  // open rather than silently hiding the course from everyone.
  return null;
}

export async function userCanSeeCourse(course: {
  enrollmentScope: string | null;
  enrollmentGroupIds: unknown;
}, userId: string): Promise<boolean> {
  const audience = await resolveCourseAudienceIds(course);
  return audience === null || audience.includes(userId);
}
