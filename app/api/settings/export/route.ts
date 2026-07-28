import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// "Download My Data" -- a real JSON export of everything this person has
// created or is a party to, not a stub. Deliberately excludes other
// people's content (e.g. a group's other members, or the full text of
// someone else's message in your conversations) beyond what's needed to
// make your own rows make sense.
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const userId = (session.user as any).id as string;

  const [
    profile,
    posts,
    comments,
    likes,
    savedPosts,
    articles,
    stories,
    messages,
    conversations,
    meetingsHosted,
    meetingInvites,
    events,
    eventAttendance,
    ideas,
    ideaVotes,
    documents,
    courseCompletions,
    certificates,
    loginEvents,
  ] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true, email: true, name: true, title: true, team: true, bio: true, avatarUrl: true,
        station: true, phone: true, skills: true, certifications: true, dateOfBirth: true, hireDate: true,
        createdAt: true,
      },
    }),
    prisma.post.findMany({ where: { authorId: userId } }),
    prisma.comment.findMany({ where: { authorId: userId } }),
    prisma.like.findMany({ where: { userId } }),
    prisma.savedPost.findMany({ where: { userId } }),
    prisma.article.findMany({ where: { authorId: userId } }),
    prisma.story.findMany({ where: { authorId: userId } }),
    prisma.message.findMany({ where: { senderId: userId } }),
    prisma.conversationParticipant.findMany({ where: { userId }, include: { conversation: true } }),
    prisma.meeting.findMany({ where: { hostId: userId } }),
    prisma.meetingInvite.findMany({ where: { userId } }),
    prisma.event.findMany({ where: { authorId: userId } }),
    prisma.eventAttendee.findMany({ where: { userId } }),
    prisma.idea.findMany({ where: { authorId: userId } }),
    prisma.ideaVote.findMany({ where: { userId } }),
    prisma.document.findMany({ where: { uploadedById: userId } }),
    prisma.courseCompletion.findMany({ where: { userId } }),
    prisma.courseCertificate.findMany({ where: { userId } }),
    prisma.loginEvent.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 100 }),
  ]);

  const exportData = {
    exportedAt: new Date().toISOString(),
    profile,
    posts,
    comments,
    likes,
    savedPosts,
    articles,
    stories,
    messagesSent: messages,
    conversations,
    meetingsHosted,
    meetingInvites,
    events,
    eventAttendance,
    ideas,
    ideaVotes,
    documentsUploaded: documents,
    courseCompletions,
    certificates,
    recentLoginHistory: loginEvents,
  };

  return new NextResponse(JSON.stringify(exportData, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="kengen-connect-my-data-${userId}.json"`,
    },
  });
}
