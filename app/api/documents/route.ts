import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Anyone can share a document to the library -- the file itself is
// already on disk by the time this runs (uploaded via /api/upload with
// context="document"); this just records the metadata.
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;

  const body = await req.json();
  const title = (body.title ?? "").trim();
  const fileUrl = body.fileUrl as string;
  const fileName = body.fileName as string;
  const fileType = body.fileType as string;
  if (!title || !fileUrl || !fileName || !fileType) {
    return NextResponse.json({ error: "Title and a file are required" }, { status: 400 });
  }
  if (title.length > 200) {
    return NextResponse.json({ error: "Title is too long (max 200 characters)." }, { status: 400 });
  }
  const description = (body.description ?? "").trim();
  if (description.length > 2000) {
    return NextResponse.json({ error: "Description is too long (max 2000 characters)." }, { status: 400 });
  }
  // fileUrl should only ever be a path handed back by our own /api/upload
  // -- pinning it to /uploads/ stops the document library from being used
  // to register arbitrary off-site links under the guise of a trusted
  // internal file.
  if (!fileUrl.startsWith("/uploads/")) {
    return NextResponse.json({ error: "Invalid file reference." }, { status: 400 });
  }

  const document = await prisma.document.create({
    data: {
      title,
      description: description || null,
      fileUrl,
      fileName,
      fileType,
      category: (body.category || "").toString().slice(0, 100) || null,
      uploadedById: userId,
      groupId: body.groupId || null,
    },
    include: { uploadedBy: true },
  });

  return NextResponse.json(document, { status: 201 });
}
