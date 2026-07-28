import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Fields a person can edit about themselves. Deliberately excludes email
// (identity), staffNumber, and supervisor -- those are org-assigned and
// shouldn't be self-service in a real HR-connected deployment.
//
// This is a true partial update: only keys actually present in the request
// body are touched. That matters because the avatar can now be changed on
// its own (tap-to-upload, sending just { avatarUrl }) without wiping out
// the rest of the profile, in addition to the full Edit Profile form
// sending everything at once.
const cleanStr = (v: unknown) => {
  const s = typeof v === "string" ? v.trim() : "";
  return s || null;
};

export async function PATCH(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;

  const body = await req.json();
  const has = (key: string) => Object.prototype.hasOwnProperty.call(body, key);
  const data: Record<string, unknown> = {};

  if (has("name")) {
    const name = (body.name ?? "").trim();
    if (!name) {
      return NextResponse.json({ error: "Name can't be empty" }, { status: 400 });
    }
    data.name = name;
  }
  if (has("title")) data.title = cleanStr(body.title);
  if (has("team")) data.team = cleanStr(body.team);
  if (has("station")) data.station = cleanStr(body.station);
  if (has("phone")) data.phone = cleanStr(body.phone);
  if (has("bio")) data.bio = cleanStr(body.bio);
  if (has("avatarUrl")) data.avatarUrl = cleanStr(body.avatarUrl);
  if (has("skills")) data.skills = cleanStr(body.skills);
  if (has("certifications")) data.certifications = cleanStr(body.certifications);
  if (has("avatarInitials")) {
    const initials = cleanStr(body.avatarInitials);
    data.avatarInitials = initials ? initials.slice(0, 3).toUpperCase() : null;
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
  }

  const user = await prisma.user.update({ where: { id: userId }, data });
  return NextResponse.json(user);
}
