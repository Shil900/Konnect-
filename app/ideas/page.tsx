import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";
import IdeaPollCard from "@/components/IdeaPollCard";
import IdeaStatusSelect from "@/components/IdeaStatusSelect";

const statusStyle: Record<string, string> = {
  submitted: "bg-gray-50 text-gray-600",
  under_review: "bg-amber-50 text-amber-800",
  approved: "bg-emerald-50 text-emerald-700",
  declined: "bg-red-50 text-red-700",
  implemented: "bg-purple-50 text-purple-700",
};

function timeAgo(date: Date) {
  const mins = Math.round((Date.now() - date.getTime()) / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

export default async function IdeasPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");
  const userId = (session.user as any).id as string;

  const [me, ideas] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { isAdmin: true } }),
    prisma.idea.findMany({
      orderBy: { createdAt: "desc" },
      include: { author: true, votes: true },
    }),
  ]);

  const sorted = [...ideas].sort((a, b) => b.votes.length - a.votes.length);

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 max-w-2xl">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-lg font-semibold">Innovation ideas</h1>
            <p className="text-xs text-gray-400">
              Got a better way to do something? Pitch it and let people vote Support / Neutral / Against.
            </p>
          </div>
          <Link
            href="/ideas/new"
            className="bg-gradient-to-br from-[#3B2E8C] to-[#F2941D] text-white rounded-full px-4 py-2 text-sm font-semibold hover:opacity-90 transition-opacity shrink-0"
          >
            Submit idea
          </Link>
        </div>

        <div className="flex flex-col gap-2">
          {sorted.length === 0 && (
            <p className="text-sm text-gray-400">No ideas submitted yet -- be the first.</p>
          )}
          {sorted.map((idea) => {
            const counts = {
              support: idea.votes.filter((v) => v.stance === "support").length,
              neutral: idea.votes.filter((v) => v.stance === "neutral").length,
              against: idea.votes.filter((v) => v.stance === "against").length,
            };
            const myStance = idea.votes.find((v) => v.userId === userId)?.stance ?? null;
            return (
              <div key={idea.id} className="bg-white border border-gray-200 rounded-2xl p-4">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <p className="font-semibold text-[15px]">{idea.title}</p>
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${
                      statusStyle[idea.status] ?? statusStyle.submitted
                    }`}
                  >
                    {idea.status.replace("_", " ")}
                  </span>
                  {idea.category && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-gray-50 text-gray-500">
                      {idea.category}
                    </span>
                  )}
                </div>
                <p className="text-sm text-gray-600 mb-3 whitespace-pre-wrap">{idea.description}</p>

                <IdeaPollCard ideaId={idea.id} counts={counts} myStance={myStance} />

                <div className="flex items-center justify-between border-t border-gray-100 pt-2 mt-1">
                  <p className="text-xs text-gray-400">
                    {idea.author.name} · {timeAgo(idea.createdAt)}
                  </p>
                  {me?.isAdmin && <IdeaStatusSelect ideaId={idea.id} status={idea.status} />}
                </div>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}
