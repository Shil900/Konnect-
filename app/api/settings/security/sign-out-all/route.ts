import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Bumps sessionVersion -- every JWT out there (this tab included) gets
// invalidated the next time lib/auth.ts's jwt callback re-checks it
// (see SessionGuard.tsx for how a tab reacts once that happens). This
// tab signs itself out immediately via the client afterward rather than
// waiting for that poll, since we already know the answer.
export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const userId = (session.user as any).id as string;

  await prisma.user.update({
    where: { id: userId },
    data: { sessionVersion: { increment: 1 } },
  });

  return NextResponse.json({ success: true });
}
