import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";
import TikTokConnectionPanel from "@/components/TikTokConnectionPanel";
import { tiktokConfigured, findConnection } from "@/lib/tiktok";

export default async function TikTokIntegrationPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");
  const userId = (session.user as any).id as string;

  const me = await prisma.user.findUnique({ where: { id: userId } });
  if (!me) redirect("/signin");

  if (!me.isAdmin) {
    return (
      <div className="flex gap-4">
        <Nav />
        <main className="flex-1 min-w-0 py-4">
          <div className="bg-white border border-gray-200 rounded-2xl p-6">
            <h1 className="text-lg font-semibold mb-1">Admins only</h1>
            <p className="text-sm text-gray-500">
              The TikTok connection is restricted to admin accounts.
            </p>
          </div>
        </main>
      </div>
    );
  }

  const connection = await findConnection();

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 max-w-xl">
        <h1 className="text-lg font-semibold mb-1">TikTok connection</h1>
        <p className="text-xs text-gray-400 mb-5">
          Connects KenGen Connect to the official @kengenkenya TikTok account so its videos can show up
          in Explore, and so official content can be sent to TikTok from here.
        </p>

        <TikTokConnectionPanel
          configured={tiktokConfigured()}
          connected={Boolean(connection)}
          username={connection?.username ?? null}
          connectedByName={connection?.connectedBy?.name ?? null}
          connectedAt={connection?.connectedAt?.toISOString() ?? null}
        />

        {!tiktokConfigured() && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mt-4 text-sm text-amber-800">
            TikTok isn't configured yet -- a TikTok Developer app needs to be created for the real
            @kengenkenya account first. See <span className="font-mono text-xs">TIKTOK_SETUP.md</span>{" "}
            in the project root for the exact steps.
          </div>
        )}
      </main>
    </div>
  );
}
