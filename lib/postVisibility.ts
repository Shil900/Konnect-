import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

// Posts made inside a private group should only be visible to that
// group's members (see app/groups/[id]/page.tsx). Without this, they'd
// still leak out through every other place posts get listed -- the main
// feed, Explore, and profile pages -- since those queries otherwise pull
// from every post regardless of group. Admins bypass this, same override
// used for direct group member management.
//
// Returns a Prisma.PostWhereInput fragment to AND into any post query.
// Cheap to call repeatedly -- it's one small query against Group.
export async function postVisibilityWhere(
  userId: string,
  isAdmin: boolean
): Promise<Prisma.PostWhereInput> {
  if (isAdmin) return {};

  const privateGroups = await prisma.group.findMany({
    where: { isPublic: false },
    select: {
      id: true,
      members: { where: { userId }, select: { userId: true } },
    },
  });

  const blockedGroupIds = privateGroups
    .filter((g) => g.members.length === 0)
    .map((g) => g.id);

  if (blockedGroupIds.length === 0) return {};

  // Posts with no group (groupId: null) are always visible; group posts
  // are visible unless their group is one of the blocked private ones.
  return {
    OR: [{ groupId: null }, { groupId: { notIn: blockedGroupIds } }],
  };
}
