import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// The E-Ticket actions the paper work ticket process reserves for the
// transport office -- opening/closing a ticket, confirming a driver's
// journey line -- are gated to whoever is signed in AND either a system
// admin or the account linked to an active Management profile (see
// Manager.userId). Everyone else can still submit journey entries (see
// /api/fleet/eticket/[id]/entries), same as any other signed-in
// employee filling in a fleet record.
export async function requireFleetManager() {
  const session = await getServerSession(authOptions);
  if (!session) {
    return { ok: false as const, error: "Not signed in", status: 401 };
  }
  const userId = (session.user as any).id as string;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { fleetManagerProfile: true },
  });
  const isFleetManager = Boolean(user?.isAdmin) || user?.fleetManagerProfile?.status === "active";
  if (!isFleetManager) {
    return { ok: false as const, error: "Transport/fleet management staff only", status: 403 };
  }
  return { ok: true as const, userId, user: user! };
}
