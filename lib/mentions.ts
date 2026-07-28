import { prisma } from "@/lib/prisma";

// Employees don't have a separate @handle field -- a mention is typed as
// "@FirstLast" with no space (e.g. "@JaneMwangi" for Jane Mwangi) and
// matched case-insensitively against every user's name with spaces and
// punctuation stripped out. That's good enough for a directory the size of
// one company; a public-facing product would want a real username field
// instead of inferring one from `name` every time.
const MENTION_RE = /@([A-Za-z][A-Za-z]*)/g;

function slugify(name: string) {
  return name.replace(/[^A-Za-z]/g, "").toLowerCase();
}

export async function extractMentionedUserIds(
  content: string,
  excludeUserId?: string
): Promise<string[]> {
  const handles = new Set<string>();
  let match: RegExpExecArray | null;
  const re = new RegExp(MENTION_RE);
  while ((match = re.exec(content))) {
    handles.add(match[1].toLowerCase());
  }
  if (handles.size === 0) return [];

  const users = await prisma.user.findMany({ select: { id: true, name: true } });
  const matched: string[] = [];
  for (const u of users) {
    if (u.id === excludeUserId) continue;
    if (handles.has(slugify(u.name))) matched.push(u.id);
  }
  return matched;
}
