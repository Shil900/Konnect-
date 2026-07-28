import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";
import Avatar from "@/components/Avatar";
import PresenceDot from "@/components/PresenceDot";
import { eligibilityLabel } from "@/lib/groupEligibility";

function splitList(value: string | null | undefined): string[] {
  if (!value) return [];
  return value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

const sectionMeta: Record<string, { title: string; hint: string }> = {
  department: { title: "Departments", hint: "Organized by function" },
  station: { title: "Power stations", hint: "Organized by site" },
  interest: { title: "Interest groups", hint: "Clubs & committees" },
  affinity: { title: "Affinity groups", hint: "Y-GEN, Blue/Pink Energy, and more" },
};

// Directory (people) and Groups used to be two separate nav entries --
// they're consolidated here into one page with a tab switcher, since both
// are really "who's who at KenGen" in different shapes. Each tab only
// fetches its own data, so switching tabs doesn't pay for both queries.
export default async function DirectoryPage({
  searchParams,
}: {
  searchParams: { tab?: string; q?: string; department?: string; station?: string };
}) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");

  const tab = searchParams.tab === "groups" ? "groups" : "people";

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 flex flex-col gap-4">
        <div className="inline-flex bg-gray-100 rounded-full p-1 w-fit text-sm">
          <Link
            href="/directory?tab=people"
            className={
              "px-4 py-1.5 rounded-full font-medium transition-colors " +
              (tab === "people" ? "bg-white shadow-sm" : "text-gray-500")
            }
          >
            People
          </Link>
          <Link
            href="/directory?tab=groups"
            className={
              "px-4 py-1.5 rounded-full font-medium transition-colors " +
              (tab === "groups" ? "bg-white shadow-sm" : "text-gray-500")
            }
          >
            Groups
          </Link>
        </div>

        {tab === "people" ? (
          <PeopleTab
            q={searchParams.q?.trim() ?? ""}
            department={searchParams.department ?? ""}
            station={searchParams.station ?? ""}
          />
        ) : (
          <GroupsTab userId={(session.user as any).id as string} />
        )}
      </main>
    </div>
  );
}

async function PeopleTab({
  q,
  department,
  station,
}: {
  q: string;
  department: string;
  station: string;
}) {
  const [teamValues, stations] = await Promise.all([
    prisma.user.findMany({
      where: { team: { not: null } },
      select: { team: true },
      distinct: ["team"],
    }),
    prisma.user.findMany({
      where: { station: { not: null } },
      select: { station: true },
      distinct: ["station"],
    }),
  ]);

  const departmentNames = Array.from(
    new Set(teamValues.map((t) => t.team).filter((t): t is string => Boolean(t)))
  ).sort();

  const where: any = {
    AND: [
      department ? { team: department } : {},
      station ? { station: station } : {},
      q
        ? {
            OR: [
              { name: { contains: q } },
              { title: { contains: q } },
              { team: { contains: q } },
              { station: { contains: q } },
              { skills: { contains: q } },
              { certifications: { contains: q } },
              { staffNumber: { contains: q } },
            ],
          }
        : {},
    ],
  };

  const employees = await prisma.user.findMany({
    where,
    orderBy: { name: "asc" },
  });

  return (
    <>
      <form className="bg-white border border-gray-200 rounded-xl p-3 flex gap-2 flex-wrap">
        <input type="hidden" name="tab" value="people" />
        <input
          type="text"
          name="q"
          defaultValue={q}
          placeholder="Search by name, title, skills, staff number..."
          className="flex-1 min-w-[200px] border border-gray-200 rounded-md px-3 py-2 text-sm"
        />
        <select
          name="department"
          defaultValue={department}
          className="border border-gray-200 rounded-md px-2 py-2 text-sm"
        >
          <option value="">All departments</option>
          {departmentNames.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
        <select
          name="station"
          defaultValue={station}
          className="border border-gray-200 rounded-md px-2 py-2 text-sm"
        >
          <option value="">All stations</option>
          {stations.map((s) => (
            <option key={s.station} value={s.station ?? ""}>
              {s.station}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="bg-accent text-white rounded-md px-4 py-2 text-sm font-medium"
        >
          Search
        </button>
      </form>

      <p className="text-xs text-gray-400">
        {employees.length} employee{employees.length === 1 ? "" : "s"}
      </p>

      <div className="grid grid-cols-2 gap-3">
        {employees.map((emp) => (
          <Link
            key={emp.id}
            href={`/profile/${emp.id}`}
            className="bg-white border border-gray-200 rounded-2xl p-4 hover:shadow-sm transition-shadow"
          >
            <div className="flex items-center gap-3 mb-2">
              <div className="relative shrink-0">
                <Avatar url={emp.avatarUrl} initials={emp.avatarInitials} size={40} />
                <PresenceDot userId={emp.id} className="absolute -bottom-0.5 -right-0.5 w-3 h-3" />
              </div>
              <div className="min-w-0">
                <p className="font-medium text-sm">{emp.name}</p>
                <p className="text-xs text-gray-500">
                  {emp.title ?? "Team member"}
                  {emp.team ? ` · ${emp.team}` : ""}
                </p>
              </div>
            </div>
            {emp.station && (
              <p className="text-xs text-gray-500 mb-2">📍 {emp.station}</p>
            )}
            {emp.skills && (
              <div className="flex flex-wrap gap-1">
                {splitList(emp.skills)
                  .slice(0, 4)
                  .map((skill) => (
                    <span
                      key={skill}
                      className="text-xs px-2 py-0.5 rounded-md bg-gray-50 text-gray-600"
                    >
                      {skill}
                    </span>
                  ))}
              </div>
            )}
          </Link>
        ))}
        {employees.length === 0 && (
          <p className="text-sm text-gray-400 col-span-2">
            No employees match that search.
          </p>
        )}
      </div>
    </>
  );
}

async function GroupsTab({ userId }: { userId: string }) {
  const [me, groups] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { isAdmin: true } }),
    prisma.group.findMany({
      include: { members: true, posts: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const sections: Record<string, typeof groups> = {
    department: [],
    station: [],
    interest: [],
    affinity: [],
  };
  for (const g of groups) {
    (sections[g.kind] ?? sections.interest).push(g);
  }

  return (
    <>
      {me?.isAdmin && (
        <div className="flex justify-end">
          <Link
            href="/groups/new"
            className="bg-gradient-to-br from-[#3B2E8C] to-[#F2941D] text-white rounded-full px-4 py-2 text-sm font-semibold hover:opacity-90 transition-opacity shrink-0"
          >
            New group
          </Link>
        </div>
      )}

      {(["department", "station", "interest", "affinity"] as const).map(
        (kind) =>
          sections[kind].length > 0 && (
            <div key={kind}>
              <div className="flex items-baseline gap-2 mb-2">
                <h2 className="text-sm font-medium">{sectionMeta[kind].title}</h2>
                <span className="text-xs text-gray-400">{sectionMeta[kind].hint}</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {sections[kind].map((g) => {
                  const eligibility = eligibilityLabel(g);
                  return (
                    <Link
                      key={g.id}
                      href={`/groups/${g.id}`}
                      className="bg-white border border-gray-200 rounded-2xl p-3 hover:shadow-sm transition-shadow"
                    >
                      <p className="text-sm font-medium">{g.name}</p>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {g.members.length} members · {g.posts.length} posts
                      </p>
                      {eligibility && (
                        <p className="text-xs text-purple-600 mt-1">{eligibility}</p>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          )
      )}

      {groups.length === 0 && (
        <p className="text-sm text-gray-400">No groups yet.</p>
      )}
    </>
  );
}
