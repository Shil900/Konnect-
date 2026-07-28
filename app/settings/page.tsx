import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";
import Avatar from "@/components/Avatar";
import SettingsPanels from "@/components/SettingsPanels";

const QUICK_NAV = [
  "Profile",
  "Privacy",
  "Notifications",
  "Appearance",
  "Communication",
  "Language & Region",
  "Accessibility",
  "Data & Storage",
  "Two-Factor Authentication",
  "Security",
];

export default async function SettingsPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");
  const userId = (session.user as any).id as string;

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) redirect("/signin");

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 max-w-xl">
        <h1 className="text-lg font-semibold mb-1">Settings</h1>
        <p className="text-xs text-gray-400 mb-5">
          Manage your profile and how KenGen Connect works for you -- every toggle here is saved for real.
        </p>

        {/* Quick jump -- the page is long enough now (10 sections) that a
            sticky index is worth the extra markup. */}
        <div className="flex flex-wrap gap-1.5 mb-5">
          {QUICK_NAV.map((label) => (
            <a
              key={label}
              href={`#${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
              className="text-xs text-gray-500 border border-gray-200 rounded-full px-3 py-1 hover:bg-gray-50"
            >
              {label}
            </a>
          ))}
        </div>

        <div className="flex flex-col gap-4">
          <section id="profile" className="bg-white border border-gray-200 rounded-2xl p-5 scroll-mt-4">
            <h2 className="text-sm font-semibold mb-4">Profile</h2>
            <div className="flex items-center gap-4">
              <Avatar url={user.avatarUrl} initials={user.avatarInitials} size={56} textSize="text-base" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{user.name}</p>
                <p className="text-xs text-gray-500 truncate">
                  {user.title ?? "Team member"}
                  {user.team ? ` · ${user.team}` : ""}
                </p>
              </div>
              <Link
                href="/profile/edit"
                className="border border-gray-200 rounded-full px-4 py-1.5 text-sm font-medium hover:bg-gray-50 transition-colors shrink-0"
              >
                Edit profile
              </Link>
            </div>
          </section>

          <SettingsPanels
            initial={{
              contactVisibility: user.contactVisibility,
              onlineStatusVisible: user.onlineStatusVisible,
              readReceiptsEnabled: user.readReceiptsEnabled,
              pushNotifications: user.pushNotifications,
              emailNotifications: user.emailNotifications,
              notifyMeetingReminders: user.notifyMeetingReminders,
              notifyCommunityActivity: user.notifyCommunityActivity,
              notifyMentions: user.notifyMentions,
              notifyCommentsReplies: user.notifyCommentsReplies,
              notifyLikesReactions: user.notifyLikesReactions,
              notifyNewsAnnouncements: user.notifyNewsAnnouncements,
              notifyEventReminders: user.notifyEventReminders,
              themePreference: user.themePreference,
              fontSize: user.fontSize,
              compactView: user.compactView,
              accentColor: user.accentColor,
              cameraDefaultOn: user.cameraDefaultOn,
              micDefaultOn: user.micDefaultOn,
              autoJoinAudio: user.autoJoinAudio,
              defaultMeetingBackground: user.defaultMeetingBackground,
              chatEnterToSend: user.chatEnterToSend,
              language: user.language,
              timeZone: user.timeZone,
              dateFormat: user.dateFormat,
              timeFormat: user.timeFormat,
              highContrast: user.highContrast,
              largerText: user.largerText,
            }}
          />

          <section id="account" className="bg-white border border-gray-200 rounded-2xl p-5 scroll-mt-4">
            <h2 className="text-sm font-semibold mb-1">Account</h2>
            <p className="text-xs text-gray-400">
              Signed in as <span className="text-gray-600">{user.email}</span>
            </p>
          </section>

          {user.isAdmin && (
            <section id="admin" className="bg-white border border-gray-200 rounded-2xl p-5 scroll-mt-4">
              <h2 className="text-sm font-semibold mb-1">Admin</h2>
              <p className="text-xs text-gray-400 mb-4">
                You have admin access on this account.
              </p>
              <div className="flex gap-2 flex-wrap">
                <Link
                  href="/admin/departments"
                  className="border border-gray-200 rounded-full px-4 py-1.5 text-sm font-medium hover:bg-gray-50 transition-colors inline-block"
                >
                  Manage departments
                </Link>
                <Link
                  href="/admin/integrations/tiktok"
                  className="border border-gray-200 rounded-full px-4 py-1.5 text-sm font-medium hover:bg-gray-50 transition-colors inline-block"
                >
                  TikTok connection
                </Link>
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
