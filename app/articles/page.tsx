import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";

function formatDate(date: Date) {
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function excerpt(text: string, len = 140) {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > len ? clean.slice(0, len).trim() + "..." : clean;
}

const categoryStyle: Record<string, string> = {
  "Company News": "bg-blue-50 text-blue-700",
  Technical: "bg-purple-50 text-purple-700",
  Safety: "bg-amber-50 text-amber-800",
  CSR: "bg-green-50 text-green-700",
  Achievements: "bg-pink-50 text-pink-700",
};

const CATEGORIES = ["Company News", "Technical", "Safety", "CSR", "Achievements"];

export default async function ArticlesPage({
  searchParams,
}: {
  searchParams: { category?: string };
}) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");

  const activeCategory = searchParams.category;
  const isKnowledgeBase = activeCategory === "Technical";

  const articles = await prisma.article.findMany({
    where: activeCategory ? { category: activeCategory } : undefined,
    orderBy: { createdAt: "desc" },
    include: { author: true },
  });

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h1 className="text-lg font-semibold">
              {isKnowledgeBase ? "Knowledge base" : "News & Articles"}
            </h1>
            <p className="text-xs text-gray-400">
              {isKnowledgeBase
                ? "Technical write-ups and how-tos from KenGen engineers and specialists"
                : "Long-form stories, technical write-ups, and company news from KenGen staff"}
            </p>
          </div>
          <Link
            href="/articles/new"
            className="bg-accent text-white rounded-full px-4 py-2 text-sm font-semibold hover:opacity-90 transition-opacity shrink-0"
          >
            Write an article
          </Link>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap mb-4">
          <Link
            href="/articles"
            className={`text-xs px-3 py-1 rounded-full transition-colors ${
              !activeCategory ? "bg-accent text-white" : "bg-gray-50 text-gray-600 hover:bg-gray-100"
            }`}
          >
            All
          </Link>
          {CATEGORIES.map((c) => (
            <Link
              key={c}
              href={`/articles?category=${encodeURIComponent(c)}`}
              className={`text-xs px-3 py-1 rounded-full transition-colors ${
                activeCategory === c ? "bg-accent text-white" : "bg-gray-50 text-gray-600 hover:bg-gray-100"
              }`}
            >
              {c === "Technical" ? "📚 Knowledge base" : c}
            </Link>
          ))}
        </div>

        {articles.length === 0 && (
          <p className="text-sm text-gray-400">
            {activeCategory ? `No articles in ${activeCategory} yet.` : "No articles yet -- be the first to publish one."}
          </p>
        )}

        <div className="grid grid-cols-2 gap-3">
          {articles.map((article) => (
            <Link
              key={article.id}
              href={`/articles/${article.id}`}
              className="bg-white border border-gray-200 rounded-2xl overflow-hidden hover:shadow-sm transition-shadow flex flex-col"
            >
              {article.coverImageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={article.coverImageUrl}
                  alt=""
                  className="w-full h-40 object-cover"
                />
              ) : (
                <div className="w-full h-40 bg-gradient-to-br from-accent to-kengenOrange" />
              )}
              <div className="p-4 flex-1 flex flex-col">
                {article.category && (
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full font-medium self-start mb-2 ${
                      categoryStyle[article.category] ?? "bg-gray-50 text-gray-600"
                    }`}
                  >
                    {article.category}
                  </span>
                )}
                <p className="font-semibold text-[15px] mb-1 leading-snug">{article.title}</p>
                <p className="text-sm text-gray-500 mb-3 flex-1">{excerpt(article.content)}</p>
                <p className="text-xs text-gray-400">
                  {article.author.name} · {formatDate(article.createdAt)}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}
