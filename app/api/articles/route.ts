import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const articles = await prisma.article.findMany({
    orderBy: { createdAt: "desc" },
    include: { author: true },
  });
  return NextResponse.json(articles);
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const body = await req.json();
  const title = (body.title ?? "").trim();
  const content = (body.content ?? "").trim();
  const coverImageUrl = (body.coverImageUrl ?? "").trim();
  const category = (body.category ?? "").trim();

  if (!title || !content) {
    return NextResponse.json({ error: "Title and content are required" }, { status: 400 });
  }
  if (title.length > 200) {
    return NextResponse.json({ error: "Title is too long (max 200 characters)." }, { status: 400 });
  }
  if (content.length > 20000) {
    return NextResponse.json({ error: "Article content is too long (max 20,000 characters)." }, { status: 400 });
  }
  // Same reasoning as the document library's fileUrl check -- only accept
  // a cover image we actually served via /api/upload, not an arbitrary URL.
  if (coverImageUrl && !coverImageUrl.startsWith("/uploads/")) {
    return NextResponse.json({ error: "Invalid cover image reference." }, { status: 400 });
  }

  const article = await prisma.article.create({
    data: {
      title,
      content,
      coverImageUrl: coverImageUrl || null,
      category: category.slice(0, 100) || null,
      authorId: (session.user as any).id,
    },
    include: { author: true },
  });

  return NextResponse.json(article, { status: 201 });
}
