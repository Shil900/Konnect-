import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Everything on the /settings page EXCEPT 2FA and the other Security-tab
// items (those touch auth/session machinery directly and have their own
// routes: /api/settings/2fa, /api/settings/security/*). This route covers
// Privacy, Notifications, Appearance, Communication, Language & Region,
// and Accessibility -- a true partial update, same "only touch keys
// actually present" pattern as /api/profile.

const ENUMS: Record<string, string[]> = {
  contactVisibility: ["everyone", "department", "nobody"],
  themePreference: ["light", "dark", "system"],
  fontSize: ["small", "medium", "large"],
  timeFormat: ["12h", "24h"],
};

const BOOL_FIELDS = [
  "onlineStatusVisible",
  "readReceiptsEnabled",
  "pushNotifications",
  "emailNotifications",
  "notifyMeetingReminders",
  "notifyCommunityActivity",
  "notifyMentions",
  "notifyCommentsReplies",
  "notifyLikesReactions",
  "notifyNewsAnnouncements",
  "notifyEventReminders",
  "compactView",
  "cameraDefaultOn",
  "micDefaultOn",
  "autoJoinAudio",
  "chatEnterToSend",
  "highContrast",
  "largerText",
];

// Free-text fields -- validated only loosely (trimmed, empty -> null where
// nullable) since these are open vocabularies (any IANA timezone name, any
// language name, any hex color), not fixed option sets.
const FREE_TEXT_FIELDS = ["language", "timeZone", "dateFormat"];

const SELECT = {
  contactVisibility: true,
  onlineStatusVisible: true,
  readReceiptsEnabled: true,
  pushNotifications: true,
  emailNotifications: true,
  notifyMeetingReminders: true,
  notifyCommunityActivity: true,
  notifyMentions: true,
  notifyCommentsReplies: true,
  notifyLikesReactions: true,
  notifyNewsAnnouncements: true,
  notifyEventReminders: true,
  themePreference: true,
  fontSize: true,
  compactView: true,
  accentColor: true,
  cameraDefaultOn: true,
  micDefaultOn: true,
  autoJoinAudio: true,
  defaultMeetingBackground: true,
  chatEnterToSend: true,
  language: true,
  timeZone: true,
  dateFormat: true,
  timeFormat: true,
  highContrast: true,
  largerText: true,
} as const;

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const userId = (session.user as any).id as string;

  const settings = await prisma.user.findUnique({ where: { id: userId }, select: SELECT });
  if (!settings) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(settings);
}

export async function PATCH(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const userId = (session.user as any).id as string;

  const body = await req.json();
  const has = (key: string) => Object.prototype.hasOwnProperty.call(body, key);
  const data: Record<string, unknown> = {};

  for (const [field, allowed] of Object.entries(ENUMS)) {
    if (has(field)) {
      if (!allowed.includes(body[field])) {
        return NextResponse.json({ error: `Invalid value for ${field}` }, { status: 400 });
      }
      data[field] = body[field];
    }
  }

  for (const field of BOOL_FIELDS) {
    if (has(field)) data[field] = Boolean(body[field]);
  }

  for (const field of FREE_TEXT_FIELDS) {
    if (has(field)) {
      const v = typeof body[field] === "string" ? body[field].trim() : "";
      if (!v) return NextResponse.json({ error: `${field} can't be empty` }, { status: 400 });
      data[field] = v;
    }
  }

  if (has("accentColor")) {
    const v = typeof body.accentColor === "string" ? body.accentColor.trim() : "";
    if (v && !/^#[0-9a-fA-F]{3,8}$/.test(v)) {
      return NextResponse.json({ error: "Accent color must be a hex value like #3B2E8C" }, { status: 400 });
    }
    data.accentColor = v || null;
  }

  if (has("defaultMeetingBackground")) {
    // Inert -- there's no virtual-background rendering pipeline in this
    // app's meeting rooms, so this is stored as a plain preference label
    // only, honestly surfaced as such in the settings UI.
    const v = typeof body.defaultMeetingBackground === "string" ? body.defaultMeetingBackground.trim() : "";
    data.defaultMeetingBackground = v || null;
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
  }

  const settings = await prisma.user.update({ where: { id: userId }, data, select: SELECT });
  return NextResponse.json(settings);
}
