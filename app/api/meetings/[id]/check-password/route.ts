import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Gate-only check, used by the password prompt shown before the browser
// even asks for camera/mic access -- doesn't create a participant row.
// The real join route (/api/meetings/[id]/join) re-checks the password
// itself too, so this can't be bypassed by skipping the prompt.
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const userId = (session.user as any).id as string;

  const meeting = await prisma.meeting.findUnique({ where: { id: params.id } });
  if (!meeting) {
    return NextResponse.json({ error: "Meeting not found" }, { status: 404 });
  }
  if (meeting.hostId === userId || !meeting.password) {
    return NextResponse.json({ ok: true });
  }

  const body = await req.json().catch(() => ({}));
  if ((body.password ?? "") !== meeting.password) {
    return NextResponse.json({ error: "Incorrect meeting password." }, { status: 403 });
  }
  return NextResponse.json({ ok: true });
}
