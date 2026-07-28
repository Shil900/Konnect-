import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Anyone can submit an idea -- the whole point of an innovation portal is
// that good ideas can come from anywhere, not just management.
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;

  const body = await req.json();
  const title = (body.title ?? "").trim();
  const description = (body.description ?? "").trim();
  if (!title || !description) {
    return NextResponse.json({ error: "Title and description are required" }, { status: 400 });
  }

  const idea = await prisma.idea.create({
    data: {
      title,
      description,
      category: body.category || null,
      authorId: userId,
    },
    include: { author: true, votes: true },
  });

  return NextResponse.json(idea, { status: 201 });
}
