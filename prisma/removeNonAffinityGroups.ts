// One-off cleanup: remove every group except the affinity groups (Y-GEN,
// Blue Energy, Pink Energy). Posts/events/documents that were tied to a
// removed group are kept but detached (groupId set to null) rather than
// deleted, so no content is lost -- they just show up as general posts.
// Safe to delete this file after running it once.
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const toRemove = await prisma.group.findMany({
    where: { kind: { not: "affinity" } },
    select: { id: true, name: true },
  });

  if (toRemove.length === 0) {
    console.log("No non-affinity groups found -- nothing to do.");
    return;
  }

  const ids = toRemove.map((g) => g.id);
  console.log(`Removing ${ids.length} groups:`, toRemove.map((g) => g.name).join(", "));

  const [postsDetached, eventsDetached, docsDetached, membersRemoved] = await Promise.all([
    prisma.post.updateMany({ where: { groupId: { in: ids } }, data: { groupId: null } }),
    prisma.event.updateMany({ where: { groupId: { in: ids } }, data: { groupId: null } }),
    prisma.document.updateMany({ where: { groupId: { in: ids } }, data: { groupId: null } }),
    prisma.groupMember.deleteMany({ where: { groupId: { in: ids } } }),
  ]);

  const { count: groupsDeleted } = await prisma.group.deleteMany({ where: { id: { in: ids } } });

  console.log(
    `Done. Deleted ${groupsDeleted} groups, detached ${postsDetached.count} posts, ${eventsDetached.count} events, ${docsDetached.count} documents, removed ${membersRemoved.count} memberships.`
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
