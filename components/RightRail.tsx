import Link from "next/link";
import { prisma } from "@/lib/prisma";
import Avatar from "./Avatar";
import { daysUntilNextOccurrence, yearsSince } from "@/lib/celebrations";

export default async function RightRail() {
  const [groups, people, celebrating] = await Promise.all([
    prisma.group.findMany({
      take: 4,
      orderBy: { createdAt: "asc" },
      include: { members: true },
    }),
    prisma.user.findMany({
      take: 4,
      orderBy: { createdAt: "desc" },
    }),
    prisma.user.findMany({
      where: { OR: [{ dateOfBirth: { not: null } }, { hireDate: { not: null } }] },
    }),
  ]);

  const today = celebrating
    .flatMap((u) => {
      const items: { user: typeof u; text: string }[] = [];
      if (u.dateOfBirth && daysUntilNextOccurrence(u.dateOfBirth) === 0) {
        items.push({ user: u, text: "🎂 Birthday today" });
      }
      if (u.hireDate && daysUntilNextOccurrence(u.hireDate) === 0) {
        items.push({ user: u, text: `🏅 ${yearsSince(u.hireDate)} years at KenGen` });
      }
      return items;
    })
    .slice(0, 4);

  return (
    <aside className="hidden lg:flex w-[280px] shrink-0 flex-col gap-3 py-4">
      {today.length > 0 && (
        <div className="bg-gradient-to-br from-[#3B2E8C]/5 to-[#F2941D]/5 border border-[#F2941D]/30 rounded-2xl p-4">
          <p className="text-sm font-semibold mb-3">Celebrating today</p>
          <div className="flex flex-col gap-3">
            {today.map(({ user, text }, i) => (
              <Link
                key={`${user.id}-${i}`}
                href={`/profile/${user.id}`}
                className="flex items-center gap-2 hover:bg-white/60 -mx-2 px-2 py-1 rounded-lg transition-colors"
              >
                <Avatar url={user.avatarUrl} initials={user.avatarInitials} size={36} textSize="text-xs" />
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{user.name}</p>
                  <p className="text-xs text-gray-500 truncate">{text}</p>
                </div>
              </Link>
            ))}
          </div>
          <Link href="/events" className="block text-xs text-accent hover:underline mt-3">
            See all celebrations
          </Link>
        </div>
      )}

      <div className="bg-white border border-gray-200 rounded-2xl p-4">
        <p className="text-sm font-semibold mb-3">Suggested groups</p>
        <div className="flex flex-col gap-3">
          {groups.map((g) => (
            <Link
              key={g.id}
              href={`/groups/${g.id}`}
              className="flex items-center gap-2 hover:bg-gray-50 -mx-2 px-2 py-1 rounded-lg transition-colors"
            >
              <div className="w-9 h-9 rounded-full bg-purple-50 flex items-center justify-center text-xs text-accent shrink-0">
                🏢
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium truncate">{g.name}</p>
                <p className="text-xs text-gray-400">{g.members.length} members</p>
              </div>
            </Link>
          ))}
        </div>
        <Link href="/directory?tab=groups" className="block text-xs text-accent hover:underline mt-3">
          See all groups
        </Link>
      </div>

      <div className="bg-white border border-gray-200 rounded-2xl p-4">
        <p className="text-sm font-semibold mb-3">People at KenGen</p>
        <div className="flex flex-col gap-3">
          {people.map((p) => (
            <Link
              key={p.id}
              href={`/profile/${p.id}`}
              className="flex items-center gap-2 hover:bg-gray-50 -mx-2 px-2 py-1 rounded-lg transition-colors"
            >
              <Avatar url={p.avatarUrl} initials={p.avatarInitials} size={36} textSize="text-xs" />
              <div className="min-w-0">
                <p className="text-sm font-medium truncate">{p.name}</p>
                <p className="text-xs text-gray-400 truncate">{p.title ?? p.team ?? ""}</p>
              </div>
            </Link>
          ))}
        </div>
        <Link href="/directory" className="block text-xs text-accent hover:underline mt-3">
          Browse the directory
        </Link>
      </div>
    </aside>
  );
}
