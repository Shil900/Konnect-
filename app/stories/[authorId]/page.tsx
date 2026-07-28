import { getServerSession } from "next-auth";
import { redirect, notFound } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";
import StoryViewer from "@/components/StoryViewer";

export default async function StoryPage({
  params,
}: {
  params: { authorId: string };
}) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");

  const [author, stories] = await Promise.all([
    prisma.user.findUnique({ where: { id: params.authorId } }),
    prisma.story.findMany({
      where: { authorId: params.authorId, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  if (!author || stories.length === 0) notFound();

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-6">
        <StoryViewer
          authorName={author.name}
          authorInitials={author.avatarInitials ?? "?"}
          stories={stories.map((s) => ({
            id: s.id,
            imageUrl: s.imageUrl,
            caption: s.caption,
            createdAt: s.createdAt.toISOString(),
          }))}
        />
      </main>
    </div>
  );
}
