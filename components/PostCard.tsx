import Link from "next/link";
import PostInteractions from "./PostInteractions";
import Avatar from "./Avatar";
import PostMenu from "./PostMenu";
import type { PollData } from "./PollCard";

type CommentItem = {
  id: string;
  content: string;
  author: { name: string };
};

type PostCardProps = {
  postId: string;
  authorId?: string;
  authorName: string;
  authorTitle?: string | null;
  authorInitials: string;
  authorAvatarUrl?: string | null;
  timestamp: string;
  content: string;
  kind?: string;
  mediaUrl?: string | null;
  mediaType?: string | null;
  mediaName?: string | null;
  likeCount: number;
  likedByMe: boolean;
  savedByMe?: boolean;
  comments: CommentItem[];
  poll?: PollData | null;
};

const kindStyle: Record<string, { label: string; className: string }> = {
  announcement: { label: "Announcement", className: "bg-amber-50 text-amber-800" },
  kudos: { label: "Kudos", className: "bg-pink-50 text-pink-700" },
  update: { label: "", className: "" },
  poll: { label: "Poll", className: "bg-purple-50 text-purple-700" },
  event: { label: "Event", className: "bg-teal-50 text-teal-700" },
  circular: { label: "Circular", className: "bg-indigo-50 text-indigo-700" },
  emergency: { label: "Emergency Alert", className: "bg-red-50 text-red-700" },
};

export default function PostCard({
  postId,
  authorId,
  authorName,
  authorTitle,
  authorInitials,
  authorAvatarUrl,
  timestamp,
  content,
  kind = "update",
  mediaUrl,
  mediaType,
  mediaName,
  likeCount,
  likedByMe,
  savedByMe = false,
  comments,
  poll,
}: PostCardProps) {
  const badge = kindStyle[kind] ?? kindStyle.update;

  return (
    <div
      id={postId}
      className={`bg-white rounded-2xl p-4 hover:shadow-sm transition-shadow ${
        kind === "emergency" ? "border-2 border-red-300" : "border border-gray-200"
      }`}
    >
      <div className="flex items-start gap-3 mb-2">
        <Avatar url={authorAvatarUrl} initials={authorInitials} size={44} textSize="text-sm" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            {authorId ? (
              <Link href={`/profile/${authorId}`} className="font-semibold text-[15px] hover:underline">
                {authorName}
              </Link>
            ) : (
              <p className="font-semibold text-[15px]">{authorName}</p>
            )}
            {badge.label && (
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium shrink-0 ${badge.className}`}>
                {badge.label}
              </span>
            )}
          </div>
          <p className="text-xs text-gray-400 truncate">
            {authorTitle && <span>{authorTitle}</span>}
            {authorTitle && " · "}
            {timestamp}
          </p>
        </div>
        <PostMenu postId={postId} authorId={authorId} />
      </div>

      <p className="text-[15px] leading-relaxed mb-3 whitespace-pre-wrap">{content}</p>

      <PostInteractions
        postId={postId}
        mediaUrl={mediaUrl}
        mediaType={mediaType}
        mediaName={mediaName}
        initialLiked={likedByMe}
        initialCount={likeCount}
        initialSaved={savedByMe}
        comments={comments}
      />
    </div>
  );
}
