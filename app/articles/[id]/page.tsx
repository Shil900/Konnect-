import { getServerSession } from "next-auth";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";

function formatDate(date: Date) {
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

const categoryStyle: Record<string, string> = {
  "Company News": "bg-blue-50 text-blue-700",
  Technical: "bg-purple-50 text-purple-700",
  Safety: "bg-amber-50 text-amber-800",
  CSR: "bg-green-50 text-green-700",
  Achievements: "bg-pink-50 text-pink-700",
};

export default async function ArticleDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");

  const article = await prisma.article.findUnique({
    where: { id: params.id },
    include: { author: true },
  });

  if (!article) notFound();

  const paragraphs = article.content.split(/\n+/).filter((p) => p.trim());

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 flex justify-center">
        <article className="w-full max-w-2xl">
          <Link href="/articles" className="text-sm text-accent hover:underline mb-3 inline-block">
            ← All articles
          </Link>

          {article.category && (
            <span
              className={`text-xs px-2 py-0.5 rounded-full font-medium inline-block mb-2 ${
                categoryStyle[article.category] ?? "bg-gray-50 text-gray-600"
              }`}
            >
              {article.category}
            </span>
          )}

          <h1 className="text-2xl font-bold leading-tight mb-3">{article.title}</h1>

          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center text-sm font-semibold text-accent shrink-0">
              {article.author.avatarInitials ?? "?"}
            </div>
            <div>
              <Link href={`/profile/${article.author.id}`} className="font-medium text-sm hover:underline">
                {article.author.name}
              </Link>
              <p className="text-xs text-gray-400">{formatDate(article.createdAt)}</p>
            </div>
          </div>

          {article.coverImageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={article.coverImageUrl}
              alt=""
              className="w-full max-h-[420px] object-cover rounded-2xl mb-5 border border-gray-100"
            />
          )}

          <div className="flex flex-col gap-4">
            {paragraphs.map((p, i) => (
              <p key={i} className="text-[15px] leading-relaxed text-gray-800 whitespace-pre-wrap">
                {p}
              </p>
            ))}
          </div>
        </article>
      </main>
    </div>
  );
}
