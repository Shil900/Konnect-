import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";
import PostCard from "@/components/PostCard";
import CreatePostForm from "@/components/CreatePostForm";
import RightRail from "@/components/RightRail";
import StoriesBar from "@/components/StoriesBar";
import { toPollProp, POST_INCLUDE_POLL } from "@/lib/postHelpers";
import { postVisibilityWhere } from "@/lib/postVisibility";

const PAGE_SIZE = 25;

function timeAgo(date: Date) {
  const mins = Math.round((Date.now() - date.getTime()) / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

export default async function FeedPage({
  searchParams,
}: {
  searchParams: { page?: string };
}) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");

  const userId = (session.user as any).id as string;
  const page = Math.max(1, parseInt(searchParams.page ?? "1", 10) || 1);

  const me = await prisma.user.findUnique({ where: { id: userId } });
  const visibility = await postVisibilityWhere(userId, me?.isAdmin ?? false);

  const [posts, total] = await Promise.all([
    prisma.post.findMany({
      where: visibility,
      orderBy: { createdAt: "desc" },
      include: {
        author: true,
        likes: true,
        savedBy: true,
        comments: { include: { author: true }, orderBy: { createdAt: "asc" } },
        ...POST_INCLUDE_POLL,
      },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.post.count({ where: visibility }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 flex flex-col gap-3">
        <StoriesBar />
        <CreatePostForm isAdmin={me?.isAdmin ?? false} />
        {posts.length === 0 && (
          <p className="text-sm text-gray-400">
            No posts yet. Run `npm run db:seed` to load sample data.
          </p>
        )}
        {posts.map((post) => (
          <PostCard
            key={post.id}
            postId={post.id}
            authorId={post.author.id}
            authorName={post.author.name}
            authorTitle={post.author.title}
            authorInitials={post.author.avatarInitials ?? "?"}
            authorAvatarUrl={post.author.avatarUrl}
            timestamp={timeAgo(post.createdAt)}
            content={post.content}
            kind={post.kind}
            mediaUrl={post.mediaUrl}
            mediaType={post.mediaType}
            mediaName={post.mediaName}
            likeCount={post.likes.length}
            likedByMe={post.likes.some((l) => l.userId === userId)}
            savedByMe={post.savedBy.some((s) => s.userId === userId)}
            comments={post.comments.map((c) => ({
              id: c.id,
              content: c.content,
              author: { name: c.author.name },
            }))}
            poll={toPollProp(post.poll, userId)}
          />
        ))}

        {totalPages > 1 && (
          <div className="flex items-center justify-between text-sm py-2">
            {page > 1 ? (
              <Link href={`/feed?page=${page - 1}`} className="text-accent hover:underline">
                ← Newer
              </Link>
            ) : (
              <span />
            )}
            <span className="text-gray-400 text-xs">
              Page {page} of {totalPages} · {total} posts
            </span>
            {page < totalPages ? (
              <Link href={`/feed?page=${page + 1}`} className="text-accent hover:underline">
                Older →
              </Link>
            ) : (
              <span />
            )}
          </div>
        )}
      </main>
      <RightRail />
    </div>
  );
}
