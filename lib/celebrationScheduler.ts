import { prisma } from "@/lib/prisma";
import { notifyUsers } from "@/lib/notify";
import { daysUntilNextOccurrence, yearsSince } from "@/lib/celebrations";

function isSameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

// Runs periodically (see server.ts) rather than on a per-request basis --
// birthdays/anniversaries were previously only visible if you happened to
// open the events calendar that day; this pushes a real notification to
// the person's department colleagues and supervisor instead, same as
// every other notification type now goes through lib/notify.ts.
export async function sweepCelebrations() {
  const today = new Date();

  const candidates = await prisma.user.findMany({
    where: { OR: [{ dateOfBirth: { not: null } }, { hireDate: { not: null } }] },
    select: {
      id: true,
      name: true,
      team: true,
      supervisorId: true,
      dateOfBirth: true,
      hireDate: true,
      celebrationNotifiedOn: true,
    },
  });

  for (const person of candidates) {
    if (person.celebrationNotifiedOn && isSameDay(person.celebrationNotifiedOn, today)) continue;

    const isBirthday = person.dateOfBirth ? daysUntilNextOccurrence(person.dateOfBirth, today) === 0 : false;
    const isAnniversary = person.hireDate ? daysUntilNextOccurrence(person.hireDate, today) === 0 : false;
    if (!isBirthday && !isAnniversary) continue;

    const colleagues = await prisma.user.findMany({
      where: {
        id: { not: person.id },
        OR: [person.team ? { team: person.team } : undefined, person.supervisorId ? { id: person.supervisorId } : undefined].filter(
          (c): c is { team: string } | { id: string } => Boolean(c)
        ),
      },
      select: { id: true },
    });

    const recipientIds = colleagues.map((c) => c.id);
    if (recipientIds.length === 0) {
      await prisma.user.update({ where: { id: person.id }, data: { celebrationNotifiedOn: today } });
      continue;
    }

    if (isBirthday) {
      await notifyUsers(recipientIds, {
        type: "celebration",
        message: `Today is ${person.name}'s birthday -- wish them well!`,
        link: "/events",
      });
    }
    if (isAnniversary && person.hireDate) {
      const years = yearsSince(person.hireDate, today);
      await notifyUsers(recipientIds, {
        type: "celebration",
        message: `${person.name} is celebrating ${years} year${years === 1 ? "" : "s"} at KenGen today!`,
        link: "/events",
      });
    }

    await prisma.user.update({ where: { id: person.id }, data: { celebrationNotifiedOn: today } });
  }
}
