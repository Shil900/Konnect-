import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";
import { postVisibilityWhere } from "@/lib/postVisibility";
import { NewsIcon, CalendarIcon, LightbulbIcon, GraduationCapIcon, FolderIcon } from "@/components/icons";
import { fetchRecentVideos } from "@/lib/tiktok";

const PER_SECTION = 8;

function timeAgo(date: Date) {
  const mins = Math.round((Date.now() - date.getTime()) / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

function formatWhen(date: Date) {
  return date.toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric" });
}

// A colorful, horizontally-scrolling card -- every non-photo section uses
// this same shape (fixed width, tinted background, icon-or-cover-image
// header) so the page reads as a lively "wall" of content rather than the
// old plain stacked list rows.
function ExploreCard({
  href,
  accent,
  coverImageUrl,
  icon,
  eyebrow,
  title,
  meta,
  when,
}: {
  href: string;
  accent: string;
  coverImageUrl?: string | null;
  icon: React.ReactNode;
  eyebrow: string;
  title: string;
  meta?: string;
  when: string;
}) {
  return (
    <Link
      href={href}
      className="group w-52 shrink-0 snap-start bg-white border border-gray-200 rounded-2xl overflow-hidden hover:shadow-md hover:-translate-y-0.5 transition-all"
    >
      <div className={`h-24 flex items-center justify-center relative overflow-hidden ${accent}`}>
        {coverImageUrl ? (
          <img src={coverImageUrl} alt="" className="w-full h-full object-cover" />
        ) : (
          <span className="opacity-70 group-hover:opacity-100 group-hover:scale-110 transition-all">{icon}</span>
        )}
        <span className="absolute top-2 left-2 text-[10px] font-semibold uppercase tracking-wide bg-white/80 backdrop-blur rounded-full px-2 py-0.5 text-gray-600">
          {eyebrow}
        </span>
      </div>
      <div className="p-3">
        <p className="text-sm font-medium line-clamp-2 leading-snug">{title}</p>
        {meta && <p className="text-xs text-gray-400 truncate mt-1">{meta}</p>}
        <p className="text-[11px] text-gray-400 mt-1.5">{when}</p>
      </div>
    </Link>
  );
}

function Row({ title, seeAllHref, children }: { title: string; seeAllHref: string; children: React.ReactNode }) {
  return (
    <section className="mb-6">
      <div className="flex items-center justify-between mb-2 px-0.5">
        <h2 className="text-sm font-semibold">{title}</h2>
        <Link href={seeAllHref} className="text-xs text-accent hover:underline">
          See all
        </Link>
      </div>
      <div className="flex gap-3 overflow-x-auto snap-x pb-1 -mx-1 px-1">{children}</div>
    </section>
  );
}

export default async function ExplorePage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");

  const userId = (session.user as any).id as string;
  const me = await prisma.user.findUnique({ where: { id: userId }, select: { isAdmin: true } });
  const visibility = await postVisibilityWhere(userId, me?.isAdmin ?? false);

  const [mediaPosts, textPosts, articles, events, ideas, courses, documents, tiktokVideos] = await Promise.all([
    prisma.post.findMany({
      where: { AND: [visibility, { mediaUrl: { not: null }, mediaType: { in: ["image", "video"] } }] },
      orderBy: { createdAt: "desc" },
      take: 16,
      include: { author: true },
    }),
    prisma.post.findMany({
      where: { AND: [visibility] },
      orderBy: { createdAt: "desc" },
      take: PER_SECTION,
      include: { author: true },
    }),
    prisma.article.findMany({
      orderBy: { createdAt: "desc" },
      take: PER_SECTION,
      include: { author: true },
    }),
    prisma.event.findMany({
      where: { startAt: { gte: new Date() } },
      orderBy: { startAt: "asc" },
      take: PER_SECTION,
      include: { author: true },
    }),
    prisma.idea.findMany({
      orderBy: { createdAt: "desc" },
      take: PER_SECTION,
      include: { author: true, votes: true },
    }),
    prisma.course.findMany({
      where: { status: "published" },
      orderBy: { createdAt: "desc" },
      take: PER_SECTION,
    }),
    prisma.document.findMany({
      orderBy: { createdAt: "desc" },
      take: PER_SECTION,
      include: { uploadedBy: true },
    }),
    // Empty array (not an error) whenever TikTok isn't connected -- see
    // lib/tiktok.ts's getValidAccessToken, and the admin connection page
    // at /admin/integrations/tiktok.
    fetchRecentVideos(12),
  ]);

  const empty =
    mediaPosts.length === 0 &&
    textPosts.length === 0 &&
    articles.length === 0 &&
    events.length === 0 &&
    ideas.length === 0 &&
    courses.length === 0 &&
    documents.length === 0 &&
    tiktokVideos.length === 0;

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 max-w-3xl">
        <div className="flex items-baseline gap-2 mb-4">
          <h1 className="text-lg font-semibold">Explore</h1>
          <span className="text-xs text-gray-400">What's new across every feed, in one place</span>
        </div>

        {empty && <p className="text-sm text-gray-400">Nothing to explore yet.</p>}

        {mediaPosts.length > 0 && (
          <section className="mb-6">
            <div className="flex items-center justify-between mb-2 px-0.5">
              <h2 className="text-sm font-semibold">Photos &amp; Videos</h2>
              <Link href="/feed" className="text-xs text-accent hover:underline">
                See all
              </Link>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
              {mediaPosts.map((p) => (
                <Link
                  key={p.id}
                  href={`/feed#${p.id}`}
                  className="group relative aspect-square rounded-xl overflow-hidden bg-gray-900"
                >
                  {p.mediaType === "video" ? (
                    <video src={p.mediaUrl!} muted playsInline className="w-full h-full object-cover" />
                  ) : (
                    <img src={p.mediaUrl!} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                  )}
                  {p.mediaType === "video" && (
                    <span className="absolute top-1.5 right-1.5 text-white drop-shadow text-sm">▶</span>
                  )}
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent text-white text-[11px] px-2 py-1.5 truncate opacity-0 group-hover:opacity-100 transition-opacity">
                    {p.author.name}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {tiktokVideos.length > 0 && (
          <section className="mb-6">
            <div className="flex items-center justify-between mb-2 px-0.5">
              <h2 className="text-sm font-semibold">On TikTok @kengenkenya</h2>
              <a
                href="https://www.tiktok.com/@kengenkenya"
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-accent hover:underline"
              >
                View profile
              </a>
            </div>
            <div className="flex gap-2 overflow-x-auto snap-x pb-1 -mx-1 px-1">
              {tiktokVideos.map((v) => (
                <a
                  key={v.id}
                  href={v.share_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group relative w-32 aspect-[9/16] shrink-0 snap-start rounded-xl overflow-hidden bg-black"
                >
                  {v.cover_image_url ? (
                    <img
                      src={v.cover_image_url}
                      alt=""
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-white/60 text-3xl">▶</div>
                  )}
                  <span className="absolute top-1.5 right-1.5 text-white drop-shadow text-sm">▶</span>
                  {v.title && (
                    <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent text-white text-[11px] px-1.5 py-1.5 line-clamp-2">
                      {v.title}
                    </span>
                  )}
                </a>
              ))}
            </div>
          </section>
        )}

        {textPosts.length > 0 && (
          <Row title="From the Feed" seeAllHref="/feed">
            {textPosts.map((p) => (
              <ExploreCard
                key={p.id}
                href={`/feed#${p.id}`}
                accent="bg-blue-50"
                icon={<span className="text-3xl">💬</span>}
                eyebrow={p.kind}
                title={p.content || "Post"}
                meta={p.author.name}
                when={timeAgo(p.createdAt)}
              />
            ))}
          </Row>
        )}

        {articles.length > 0 && (
          <Row title="News & Articles" seeAllHref="/articles">
            {articles.map((a) => (
              <ExploreCard
                key={a.id}
                href={`/articles/${a.id}`}
                accent="bg-purple-50 text-purple-500"
                coverImageUrl={a.coverImageUrl}
                icon={<NewsIcon size={30} />}
                eyebrow={a.category || "Article"}
                title={a.title}
                meta={a.author.name}
                when={timeAgo(a.createdAt)}
              />
            ))}
          </Row>
        )}

        {events.length > 0 && (
          <Row title="Upcoming Events" seeAllHref="/events">
            {events.map((e) => (
              <ExploreCard
                key={e.id}
                href="/events"
                accent="bg-amber-50 text-amber-500"
                icon={<CalendarIcon size={30} />}
                eyebrow={e.kind === "celebration" ? "Celebration" : "Event"}
                title={e.title}
                meta={e.location ?? e.author.name}
                when={formatWhen(e.startAt)}
              />
            ))}
          </Row>
        )}

        {ideas.length > 0 && (
          <Row title="Innovation Ideas" seeAllHref="/ideas">
            {ideas.map((i) => (
              <ExploreCard
                key={i.id}
                href="/ideas"
                accent="bg-emerald-50 text-emerald-500"
                icon={<LightbulbIcon size={30} />}
                eyebrow={i.category || "Idea"}
                title={i.title}
                meta={`${i.votes.length} vote${i.votes.length === 1 ? "" : "s"} · ${i.author.name}`}
                when={timeAgo(i.createdAt)}
              />
            ))}
          </Row>
        )}

        {courses.length > 0 && (
          <Row title="Learning" seeAllHref="/training">
            {courses.map((c) => (
              <ExploreCard
                key={c.id}
                href={`/training/${c.id}`}
                accent="bg-pink-50 text-pink-500"
                coverImageUrl={c.thumbnailUrl}
                icon={<GraduationCapIcon size={30} />}
                eyebrow={c.category || "Course"}
                title={c.title}
                meta={c.shortDescription ?? undefined}
                when={timeAgo(c.createdAt)}
              />
            ))}
          </Row>
        )}

        {documents.length > 0 && (
          <Row title="Documents" seeAllHref="/documents">
            {documents.map((d) => (
              <ExploreCard
                key={d.id}
                href={d.fileUrl}
                accent="bg-slate-100 text-slate-500"
                icon={<FolderIcon size={30} />}
                eyebrow={d.category || d.fileType}
                title={d.title}
                meta={d.uploadedBy.name}
                when={timeAgo(d.createdAt)}
              />
            ))}
          </Row>
        )}
      </main>
    </div>
  );
}
