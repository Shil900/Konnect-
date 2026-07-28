import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import AddStoryButton from "./AddStoryButton";

// Instagram-style row of circular story bubbles. Stories expire 24h after
// posting -- only active ones are fetched, grouped by author.
export default async function StoriesBar() {
  const session = await getServerSession(authOptions);
  if (!session) return null;
  const userId = (session.user as any).id as string;

  const stories = await prisma.story.findMany({
    where: { expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
    include: { author: true },
  });

  const byAuthor = new Map<string, typeof stories>();
  for (const s of stories) {
    const list = byAuthor.get(s.authorId) ?? [];
    list.push(s);
    byAuthor.set(s.authorId, list);
  }

  const ownStories = byAuthor.get(userId);
  const hasOwnStory = Boolean(ownStories);
  const otherAuthors = [...byAuthor.entries()].filter(([id]) => id !== userId);

  return (
    <div className="bg-white border border-gray-200 rounded-2xl px-4 py-3 mb-1 flex gap-4 overflow-x-auto">
      <AddStoryButton hasOwnStory={hasOwnStory} ownStoryImageUrl={ownStories?.[0]?.imageUrl} />

      {otherAuthors.map(([authorId, list]) => (
        <Link
          key={authorId}
          href={`/stories/${authorId}`}
          className="flex flex-col items-center gap-1 shrink-0 w-16"
        >
          <div className="w-14 h-14 rounded-full flex items-center justify-center p-[2px] bg-gradient-to-tr from-kengenOrange via-pink-500 to-accent">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={list[0].imageUrl}
              alt={list[0].author.name}
              className="w-full h-full rounded-full object-cover border-2 border-white"
            />
          </div>
          <span className="text-[11px] text-gray-600 truncate w-full text-center">
            {list[0].author.name.split(" ")[0]}
          </span>
        </Link>
      ))}

      {otherAuthors.length === 0 && !hasOwnStory && (
        <p className="text-xs text-gray-400 self-center">
          No active stories yet -- be the first to post one.
        </p>
      )}
    </div>
  );
}
