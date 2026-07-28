import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// List all active (non-expired) stories, most recent first.
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const stories = await prisma.story.findMany({
    where: { expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
    include: { author: true },
  });

  return NextResponse.json(stories);
}

// Post a new story. Expires 24h from creation.
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const body = await req.json();
  const imageUrl = (body.imageUrl ?? "").trim();
  const caption = (body.caption ?? "").trim();
  if (!imageUrl) {
    return NextResponse.json({ error: "An image URL is required" }, { status: 400 });
  }

  const now = new Date();
  const story = await prisma.story.create({
    data: {
      authorId: (session.user as any).id,
      imageUrl,
      caption: caption || null,
      createdAt: now,
      expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
    },
    include: { author: true },
  });

  return NextResponse.json(story, { status: 201 });
}
