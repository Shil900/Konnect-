import type { PollData } from "@/components/PollCard";

type PollWithVotes = {
  id: string;
  options: { id: string; text: string; votes: { userId: string }[] }[];
} | null;

// Shared shape -> PollCard prop conversion, used by every page that lists
// posts (Feed, Group, Saved, Profile) so the "which option did I vote for"
// lookup logic only lives in one place.
export function toPollProp(poll: PollWithVotes, userId: string): PollData | null {
  if (!poll) return null;
  const myOption = poll.options.find((o) => o.votes.some((v) => v.userId === userId));
  return {
    id: poll.id,
    options: poll.options.map((o) => ({ id: o.id, text: o.text, voteCount: o.votes.length })),
    myOptionId: myOption?.id ?? null,
  };
}

export const POST_INCLUDE_POLL = {
  poll: { include: { options: { include: { votes: true } } } },
} as const;
