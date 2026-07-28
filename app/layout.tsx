import "./globals.css";
import Providers from "./providers";
import { fullProductName, config } from "@/lib/config";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import EmergencyBanner from "@/components/EmergencyBanner";

export const metadata = {
  title: fullProductName,
  description: `Internal social network for ${config.companyName}`,
};

// Runs before React hydrates so the page never flashes the wrong theme.
// Reads the saved preference, falling back to the OS-level preference the
// very first time a visitor loads the app.
const themeInitScript = `
(function () {
  try {
    var stored = localStorage.getItem("theme");
    // "system" (an explicit choice from the settings page) is treated the
    // same as no stored value at all -- both mean "compute from the OS".
    var prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    var theme = (stored && stored !== "system") ? stored : (prefersDark ? "dark" : "light");
    if (theme === "dark") document.documentElement.classList.add("dark");
  } catch (e) {}
})();
`;

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Only signed-in visitors ever see this (the landing/signin/signup pages
  // have no session), and it's the single most recent emergency post
  // site-wide -- not scoped to a group -- since the point of an emergency
  // alert is that nobody misses it regardless of what they're looking at.
  const session = await getServerSession(authOptions);
  const userId = session ? ((session.user as any).id as string) : null;

  const [latestEmergency, appearance] = await Promise.all([
    userId
      ? prisma.post.findFirst({
          where: { kind: "emergency" },
          orderBy: { createdAt: "desc" },
          select: { id: true, content: true },
        })
      : null,
    // Appearance/Accessibility settings are applied server-side here
    // (rather than a client effect) so there's no flash of default
    // styling -- same reasoning as the pre-hydration theme script above,
    // just for the fields that don't depend on the visitor's OS.
    userId
      ? prisma.user.findUnique({
          where: { id: userId },
          select: { fontSize: true, compactView: true, highContrast: true, largerText: true, accentColor: true },
        })
      : null,
  ]);

  // Font size + "Larger Text" (Accessibility) both work by changing the
  // root font-size -- every Tailwind text-* class in this app is rem-based,
  // so this scales the entire UI's type at once instead of needing a class
  // override per utility.
  const FONT_SIZE_PX: Record<string, number> = { small: 15, medium: 16, large: 18 };
  let rootFontSize = FONT_SIZE_PX[appearance?.fontSize ?? "medium"] ?? 16;
  if (appearance?.largerText) rootFontSize += 3;

  const htmlClassNames = [
    appearance?.compactView ? "compact" : "",
    appearance?.highContrast ? "high-contrast" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const htmlStyle: React.CSSProperties = { fontSize: `${rootFontSize}px` };
  if (appearance?.accentColor) {
    (htmlStyle as any)["--accent-color"] = appearance.accentColor;
  }

  return (
    <html lang="en" suppressHydrationWarning className={htmlClassNames} style={htmlStyle}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <Providers>
          {/* pt/pb make room for Nav's fixed mobile top+bottom bars, which
              take the sidebar's place on small screens (see Nav.tsx) --
              desktop has no fixed bars so those collapse to 0. */}
          <div className="max-w-6xl mx-auto px-4 pt-14 pb-16 md:pt-0 md:pb-0">
            <EmergencyBanner alert={latestEmergency} />
            {children}
          </div>
        </Providers>
      </body>
    </html>
  );
}
