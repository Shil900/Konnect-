import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Every admin-only API route independently re-checks the isAdmin flag
// against the database (rather than trusting anything client-supplied),
// since the NextAuth session/JWT doesn't carry it.
export async function requireAdmin() {
  const session = await getServerSession(authOptions);
  if (!session) {
    return { ok: false as const, error: "Not signed in", status: 401 };
  }
  const userId = (session.user as any).id as string;
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user?.isAdmin) {
    return { ok: false as const, error: "Admins only", status: 403 };
  }
  return { ok: true as const, userId, user };
}
