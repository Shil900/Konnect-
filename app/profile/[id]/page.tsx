import { getServerSession } from "next-auth";
import { redirect, notFound } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";
import PostCard from "@/components/PostCard";
import MessageButton from "@/components/MessageButton";
import Avatar from "@/components/Avatar";
import EditableAvatar from "@/components/EditableAvatar";
import { GearIcon } from "@/components/icons";
import Link from "next/link";
import { toPollProp, POST_INCLUDE_POLL } from "@/lib/postHelpers";
import { postVisibilityWhere } from "@/lib/postVisibility";

function splitList(value: string | null | undefined): string[] {
  if (!value) return [];
  return value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function timeAgo(date: Date) {
  const mins = Math.round((Date.now() - date.getTime()) / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

export default async function ProfilePage({
  params,
}: {
  params: { id: string };
}) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");

  const currentUserId = (session.user as any).id as string;
  const viewer = await prisma.user.findUnique({ where: { id: currentUserId }, select: { isAdmin: true } });
  const visibility = await postVisibilityWhere(currentUserId, viewer?.isAdmin ?? false);

  const user = await prisma.user.findUnique({
    where: { id: params.id },
    include: {
      posts: {
        where: visibility,
        orderBy: { createdAt: "desc" },
        take: 50,
        include: {
          likes: true,
          savedBy: true,
          comments: { include: { author: true }, orderBy: { createdAt: "asc" } },
          ...POST_INCLUDE_POLL,
        },
      },
      groupMembers: { include: { group: true } },
      supervisor: true,
    },
  });

  if (!user) notFound();

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4">
        <div className="bg-gray-50 rounded-xl p-6 mb-3">
          <div className="flex gap-4 items-center">
            {currentUserId === user.id ? (
              <EditableAvatar url={user.avatarUrl} initials={user.avatarInitials} size={64} textSize="text-lg" />
            ) : (
              <Avatar url={user.avatarUrl} initials={user.avatarInitials} size={64} textSize="text-lg" />
            )}
            <div className="flex-1">
              <p className="text-lg font-medium">{user.name}</p>
              <p className="text-sm text-gray-500">
                {user.title ?? "Team member"}
                {user.team ? ` · ${user.team}` : ""}
              </p>
            </div>
            {currentUserId !== user.id ? (
              <MessageButton userId={user.id} />
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/profile/edit"
                  className="border border-gray-200 rounded-full px-4 py-1.5 text-sm font-medium hover:bg-gray-50 transition-colors"
                >
                  ✏️ Edit profile
                </Link>
                <Link
                  href="/settings"
                  aria-label="Settings"
                  title="Settings"
                  className="border border-gray-200 rounded-full w-9 h-9 flex items-center justify-center hover:bg-gray-50 transition-colors shrink-0"
                >
                  <GearIcon size={18} />
                </Link>
              </div>
            )}
          </div>
          {user.bio && <p className="text-sm mt-3">{user.bio}</p>}
          <div className="flex gap-6 mt-4 pt-3 border-t border-gray-200 text-sm">
            <span>
              <b className="font-medium">{user.posts.length}</b>{" "}
              <span className="text-gray-500">posts</span>
            </span>
            <span>
              <b className="font-medium">{user.groupMembers.length}</b>{" "}
              <span className="text-gray-500">groups</span>
            </span>
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-4 mb-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          {user.staffNumber && (
            <div>
              <span className="text-gray-500">Staff number: </span>
              {user.staffNumber}
            </div>
          )}
          {user.station && (
            <div>
              <span className="text-gray-500">Station: </span>
              {user.station}
            </div>
          )}
          {user.phone && (
            <div>
              <span className="text-gray-500">Phone: </span>
              {user.phone}
            </div>
          )}
          {user.supervisor && (
            <div>
              <span className="text-gray-500">Supervisor: </span>
              <Link href={`/profile/${user.supervisor.id}`} className="text-accent hover:underline">
                {user.supervisor.name}
              </Link>
            </div>
          )}
          {user.skills && (
            <div className="col-span-2">
              <span className="text-gray-500 block mb-1">Skills</span>
              <div className="flex flex-wrap gap-1">
                {splitList(user.skills).map((skill) => (
                  <span key={skill} className="text-xs px-2 py-0.5 rounded-md bg-gray-50 text-gray-600">
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}
          {user.certifications && (
            <div className="col-span-2">
              <span className="text-gray-500 block mb-1">Certifications</span>
              <div className="flex flex-wrap gap-1">
                {splitList(user.certifications).map((cert) => (
                  <span key={cert} className="text-xs px-2 py-0.5 rounded-md bg-amber-50 text-amber-800">
                    {cert}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {user.posts.some((p) => p.mediaType === "image") && (
          <div className="bg-white border border-gray-200 rounded-xl p-4 mb-3">
            <p className="text-xs text-gray-500 mb-2">📷 Photos</p>
            <div className="grid grid-cols-3 gap-1">
              {user.posts
                .filter((p) => p.mediaType === "image")
                .map((p) => (
                  <a
                    key={p.id}
                    href={`#${p.id}`}
                    className="aspect-square block overflow-hidden rounded-sm bg-gray-100"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={p.mediaUrl!}
                      alt=""
                      className="w-full h-full object-cover hover:opacity-90 transition-opacity"
                    />
                  </a>
                ))}
            </div>
          </div>
        )}

        <div className="flex flex-col gap-3">
          {user.posts.map((post) => (
            <PostCard
              key={post.id}
              postId={post.id}
              authorName={user.name}
              authorTitle={user.title}
              authorInitials={user.avatarInitials ?? "?"}
              authorAvatarUrl={user.avatarUrl}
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
        </div>
      </main>
    </div>
  );
}
