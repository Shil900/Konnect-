import { getServerSession } from "next-auth";
import { redirect, notFound } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";
import PostCard from "@/components/PostCard";
import CreatePostForm from "@/components/CreatePostForm";
import GroupJoinButton from "@/components/GroupJoinButton";
import GroupMembersManager from "@/components/GroupMembersManager";
import DeleteGroupButton from "@/components/DeleteGroupButton";
import { toPollProp, POST_INCLUDE_POLL } from "@/lib/postHelpers";
import { checkGroupEligibility, eligibilityLabel } from "@/lib/groupEligibility";

function timeAgo(date: Date) {
  const mins = Math.round((Date.now() - date.getTime()) / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

export default async function GroupPage({
  params,
}: {
  params: { id: string };
}) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");

  const currentUserId = (session.user as any).id as string;
  const me = await prisma.user.findUnique({ where: { id: currentUserId } });

  // Fetch the group without its posts first -- whether the viewer is
  // allowed to see the post feed at all depends on membership (for
  // private groups), so we decide that before pulling any post data.
  const group = await prisma.group.findUnique({
    where: { id: params.id },
    include: { members: { include: { user: true } } },
  });

  if (!group) notFound();

  const isMember = group.members.some((m) => m.userId === currentUserId);
  const { eligible, reason } = checkGroupEligibility(group, {
    dateOfBirth: me?.dateOfBirth ?? null,
    gender: me?.gender ?? null,
  });
  const eligibility = eligibilityLabel(group);

  // Private groups keep their post feed members-only; public groups stay
  // open to everyone signed in. Admins can always see in, same override
  // pattern used for direct member management below.
  const canViewPosts = group.isPublic || isMember || (me?.isAdmin ?? false);

  const posts = canViewPosts
    ? await prisma.post.findMany({
        where: { groupId: group.id },
        orderBy: { createdAt: "desc" },
        take: 50,
        include: {
          author: true,
          likes: true,
          savedBy: true,
          comments: { include: { author: true }, orderBy: { createdAt: "asc" } },
          ...POST_INCLUDE_POLL,
        },
      })
    : [];

  let candidates: { id: string; name: string }[] = [];
  if (me?.isAdmin) {
    const memberIds = new Set(group.members.map((m) => m.userId));
    const allUsers = await prisma.user.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    });
    candidates = allUsers.filter((u) => !memberIds.has(u.id));
  }

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 flex gap-4">
        <div className="flex-1 min-w-0 flex flex-col gap-3">
          <div className="bg-gray-50 rounded-xl p-6">
            <div className="flex items-start justify-between gap-3 mb-1">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-lg font-medium">{group.name}</p>
                <span className="text-xs px-2 py-0.5 rounded-md bg-white border border-gray-200 text-gray-500 capitalize">
                  {group.kind}
                </span>
                {eligibility && (
                  <span className="text-xs px-2 py-0.5 rounded-md bg-purple-50 text-purple-600">
                    {eligibility}
                  </span>
                )}
              </div>
              <GroupJoinButton
                groupId={group.id}
                isMember={isMember}
                eligible={eligible}
                reason={reason}
              />
            </div>
            <p className="text-sm text-gray-500 mb-2">
              {group.members.length} members ·{" "}
              {group.isPublic ? "Public group" : "Private group"}
            </p>
            {group.description && (
              <p className="text-sm">{group.description}</p>
            )}
          </div>

          {canViewPosts ? (
            <>
              <CreatePostForm groupId={group.id} isAdmin={me?.isAdmin ?? false} />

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
                  likedByMe={post.likes.some((l) => l.userId === currentUserId)}
                  savedByMe={post.savedBy.some((s) => s.userId === currentUserId)}
                  comments={post.comments.map((c) => ({
                    id: c.id,
                    content: c.content,
                    author: { name: c.author.name },
                  }))}
                  poll={toPollProp(post.poll, currentUserId)}
                />
              ))}
            </>
          ) : (
            <div className="bg-white border border-gray-200 rounded-xl p-8 text-center">
              <p className="text-sm font-medium mb-1">This is a private group</p>
              <p className="text-sm text-gray-500 mb-4">
                Join {group.name} to see its posts and take part in the discussion.
              </p>
              <div className="flex justify-center">
                <GroupJoinButton
                  groupId={group.id}
                  isMember={isMember}
                  eligible={eligible}
                  reason={reason}
                />
              </div>
            </div>
          )}
        </div>

        <aside className="hidden lg:block w-[220px] shrink-0">
          <div className="bg-gray-50 rounded-md p-4">
            <p className="text-xs text-gray-500 mb-2">Members</p>
            <div className="flex flex-wrap gap-1">
              {group.members.map((m) => (
                <div
                  key={m.id}
                  title={m.role === "leader" ? `${m.user.name} (Leader)` : m.user.name}
                  className={
                    "w-7 h-7 rounded-full flex items-center justify-center text-[11px] " +
                    (m.role === "leader"
                      ? "bg-amber-100 text-amber-700 ring-2 ring-amber-300"
                      : "bg-blue-50 text-accent")
                  }
                >
                  {m.user.avatarInitials ?? "?"}
                </div>
              ))}
            </div>
          </div>

          {me?.isAdmin && (
            <GroupMembersManager
              groupId={group.id}
              members={group.members.map((m) => ({
                userId: m.userId,
                name: m.user.name,
                avatarInitials: m.user.avatarInitials,
                role: m.role,
              }))}
              candidates={candidates}
            />
          )}

          {me?.isAdmin && <DeleteGroupButton groupId={group.id} groupName={group.name} />}
        </aside>
      </main>
    </div>
  );
}
