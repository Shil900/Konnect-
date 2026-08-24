import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import BrandMark from "./BrandMark";
import NotificationBadge from "./NotificationBadge";
import {
  HomeIcon,
  ExploreIcon,
  NewsIcon,
  DirectoryIcon,
  BellIcon,
  MessageIcon,
  VideoIcon,
  CalendarIcon,
  LightbulbIcon,
  GraduationCapIcon,
  ProfileIcon,
  TruckIcon,
} from "./icons";

// Explore sits right after Home -- it's a digest of every other feed
// (posts, articles, events, ideas, learning, documents), so it reads as a
// broader version of Home rather than an unrelated destination. Saved and
// Documents still don't have their own nav slot (see the profile page /
// documents page directly for those).
export default async function Nav() {
  const session = await getServerSession(authOptions);
  const userId = session ? ((session.user as any).id as string) : null;
  const unreadCount = userId
    ? await prisma.notification.count({ where: { recipientId: userId, read: false } })
    : 0;

  const links = [
    { href: "/feed", label: "Home", mobileLabel: "Home", Icon: HomeIcon },
    { href: "/explore", label: "Explore", mobileLabel: "Explore", Icon: ExploreIcon },
    { href: "/messages", label: "Messages", mobileLabel: "Messages", Icon: MessageIcon },
    { href: "/meetings", label: "Meetings", mobileLabel: "Meetings", Icon: VideoIcon },
    { href: "/directory", label: "Directory", mobileLabel: "Directory", Icon: DirectoryIcon },
    { href: "/events", label: "Events", mobileLabel: "Events", Icon: CalendarIcon },
    { href: "/training", label: "Learning", mobileLabel: "Learning", Icon: GraduationCapIcon },
    { href: "/fleet", label: "Fleet", mobileLabel: "Fleet", Icon: TruckIcon },
    { href: "/articles", label: "News & Articles", mobileLabel: "News", Icon: NewsIcon },
    { href: "/ideas", label: "Innovation Ideas", mobileLabel: "Ideas", Icon: LightbulbIcon },
    { href: `/profile/${userId ?? ""}`, label: "Profile", mobileLabel: "Profile", Icon: ProfileIcon },
  ];

  return (
    <>
      {/* Desktop sidebar -- sticky + internally scrollable now that there
          are enough destinations that the list can run past one viewport
          on a shorter laptop screen. */}
      <nav className="hidden md:flex w-[220px] flex-col gap-0.5 py-4 shrink-0 sticky top-0 max-h-screen overflow-y-auto">
        <Link href="/feed" className="px-3 pb-4 block w-fit">
          <BrandMark />
        </Link>
        {links.map((l, i) => (
          <Link
            key={l.href}
            href={l.href}
            style={{ "--nav-delay": `${i * 35}ms` } as React.CSSProperties}
            className="nav-cascade-item flex items-center gap-4 px-3 py-2 rounded-full text-[14px] text-gray-700 hover:bg-gray-100 transition-colors"
          >
            <l.Icon size={20} className="shrink-0" />
            {l.label}
          </Link>
        ))}
        {/* Notifications -- last item in the sidebar's stack. */}
        <Link
          href="/notifications"
          className="relative flex items-center gap-4 px-3 py-2 mt-0.5 rounded-full text-[14px] text-gray-700 hover:bg-gray-100 transition-colors"
        >
          <span className="relative shrink-0">
            <BellIcon size={20} />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1.5">
                <NotificationBadge initialCount={unreadCount} />
              </span>
            )}
          </span>
          Notifications
        </Link>
      </nav>

      {/* Mobile top bar -- branding plus the notification bell, so both
          are reachable even though the main 9-item list lives in the
          bottom tab bar instead. */}
      <div className="md:hidden fixed top-0 inset-x-0 z-30 bg-white border-b border-gray-200 flex items-center justify-between px-4 py-2">
        <Link href="/feed">
          <BrandMark size={26} />
        </Link>
        <Link href="/notifications" aria-label="Notifications" className="relative w-8 h-8 flex items-center justify-center text-gray-600">
          <BellIcon size={20} />
          {unreadCount > 0 && (
            <span className="absolute top-0 right-0">
              <NotificationBadge initialCount={unreadCount} />
            </span>
          )}
        </Link>
      </div>

      {/* Mobile bottom tab bar -- every main destination gets a slot, laid
          out in a horizontally scrollable strip. */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-gray-200 overflow-x-auto"
        style={{ WebkitOverflowScrolling: "touch" }}
      >
        <div className="flex items-center gap-0.5 px-2 py-1.5 w-max">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="relative flex flex-col items-center justify-center gap-0.5 text-gray-500 w-14 py-1 shrink-0"
            >
              <l.Icon size={20} />
              <span className="text-[9px] leading-none whitespace-nowrap">{l.mobileLabel}</span>
            </Link>
          ))}
        </div>
      </nav>
    </>
  );
}
