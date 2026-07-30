import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";
import PostCard from "@/components/PostCard";
import { toPollProp, POST_INCLUDE_POLL } from "@/lib/postHelpers";

function timeAgo(date: Date) {
  const mins = Math.round((Date.now() - date.getTime()) / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

export default async function SavedPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");
  const userId = (session.user as any).id as string;

  const saved = await prisma.savedPost.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    include: {
      post: {
        include: {
          author: true,
          likes: true,
          savedBy: true,
          comments: { include: { author: true }, orderBy: { createdAt: "asc" } },
          ...POST_INCLUDE_POLL,
        },
      },
    },
  });

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 flex flex-col gap-3">
        <div className="flex items-baseline gap-2 mb-1">
          <h1 className="text-lg font-semibold">Saved</h1>
          <span className="text-xs text-gray-400">Posts you've bookmarked</span>
        </div>

        {saved.length === 0 && (
          <p className="text-sm text-gray-400">
            Nothing saved yet -- tap the bookmark icon on any post to keep it here.
          </p>
        )}

        {saved.map(({ post }) => (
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
            savedByMe={true}
            comments={post.comments.map((c) => ({
              id: c.id,
              content: c.content,
              author: { name: c.author.name },
            }))}
            poll={toPollProp(post.poll, userId)}
          />
        ))}
      </main>
    </div>
  );
}
