"use client";

import { useEffect, useState } from "react";
import { signOut } from "next-auth/react";
import Link from "next/link";
import ThemeToggle from "./ThemeToggle";

// Every field this covers is a real column on User (see prisma/schema.prisma)
// read/written through /api/settings -- this is the entire settings page
// minus Profile/Account/Admin (those stay server-rendered in
// app/settings/page.tsx) and 2FA/Security (their own sub-components below,
// since those touch auth/session state instead of plain preferences).

type Settings = {
  contactVisibility: string;
  onlineStatusVisible: boolean;
  readReceiptsEnabled: boolean;
  pushNotifications: boolean;
  emailNotifications: boolean;
  notifyMeetingReminders: boolean;
  notifyCommunityActivity: boolean;
  notifyMentions: boolean;
  notifyCommentsReplies: boolean;
  notifyLikesReactions: boolean;
  notifyNewsAnnouncements: boolean;
  notifyEventReminders: boolean;
  themePreference: string;
  fontSize: string;
  compactView: boolean;
  accentColor: string | null;
  cameraDefaultOn: boolean;
  micDefaultOn: boolean;
  autoJoinAudio: boolean;
  defaultMeetingBackground: string | null;
  chatEnterToSend: boolean;
  language: string;
  timeZone: string;
  dateFormat: string;
  timeFormat: string;
  highContrast: boolean;
  largerText: boolean;
};

function SavedPill({ status }: { status: "idle" | "saving" | "saved" | "error" }) {
  if (status === "idle") return null;
  return (
    <span
      className={`text-[11px] ml-2 ${
        status === "error" ? "text-red-500" : status === "saving" ? "text-gray-400" : "text-green-600"
      }`}
    >
      {status === "saving" ? "Saving…" : status === "error" ? "Couldn't save" : "Saved"}
    </span>
  );
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={title.toLowerCase().replace(/[^a-z0-9]+/g, "-")} className="bg-white border border-gray-200 rounded-2xl p-5 scroll-mt-4">
      <h2 className="text-sm font-semibold mb-1">{title}</h2>
      {description && <p className="text-xs text-gray-400 mb-4">{description}</p>}
      <div className="flex flex-col gap-3">{children}</div>
    </section>
  );
}

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-4 text-sm cursor-pointer">
      <span className="text-gray-700">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative w-10 h-6 rounded-full transition-colors shrink-0 ${checked ? "bg-accent" : "bg-gray-200"}`}
      >
        <span
          className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
            checked ? "translate-x-4" : ""
          }`}
        />
      </button>
    </label>
  );
}

function SelectRow({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-4 text-sm">
      <span className="text-gray-700">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="border border-gray-200 rounded-md px-2 py-1.5 text-sm bg-white"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function SettingsPanels({ initial }: { initial: Settings }) {
  const [s, setS] = useState<Settings>(initial);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");

  async function save(partial: Partial<Settings>) {
    setS((prev) => ({ ...prev, ...partial }));
    setStatus("saving");
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(partial),
      });
      if (!res.ok) throw new Error();
      setStatus("saved");
      setTimeout(() => setStatus("idle"), 1500);
    } catch {
      setStatus("error");
    }
  }

  return (
    <>
      {/* Privacy */}
      <Section title="Privacy">
        <SelectRow
          label="Who can see my contact details"
          value={s.contactVisibility}
          options={[
            { value: "everyone", label: "Everyone" },
            { value: "department", label: "My department only" },
            { value: "nobody", label: "Nobody" },
          ]}
          onChange={(v) => save({ contactVisibility: v })}
        />
        <ToggleRow label="Show my online status" checked={s.onlineStatusVisible} onChange={(v) => save({ onlineStatusVisible: v })} />
        <ToggleRow label="Send read receipts in messages" checked={s.readReceiptsEnabled} onChange={(v) => save({ readReceiptsEnabled: v })} />
        <SavedPill status={status} />
      </Section>

      {/* Notifications */}
      <Section title="Notifications" description="Master switches at top gate everything below them.">
        <ToggleRow label="Push notifications" checked={s.pushNotifications} onChange={(v) => save({ pushNotifications: v })} />
        <ToggleRow label="Email notifications" checked={s.emailNotifications} onChange={(v) => save({ emailNotifications: v })} />
        <div className="h-px bg-gray-100 my-1" />
        <ToggleRow label="Meeting reminders" checked={s.notifyMeetingReminders} onChange={(v) => save({ notifyMeetingReminders: v })} />
        <ToggleRow label="Community activity" checked={s.notifyCommunityActivity} onChange={(v) => save({ notifyCommunityActivity: v })} />
        <ToggleRow label="Mentions" checked={s.notifyMentions} onChange={(v) => save({ notifyMentions: v })} />
        <ToggleRow label="Comments & replies" checked={s.notifyCommentsReplies} onChange={(v) => save({ notifyCommentsReplies: v })} />
        <ToggleRow label="Likes & reactions" checked={s.notifyLikesReactions} onChange={(v) => save({ notifyLikesReactions: v })} />
        <ToggleRow label="News & announcements" checked={s.notifyNewsAnnouncements} onChange={(v) => save({ notifyNewsAnnouncements: v })} />
        <ToggleRow label="Event reminders" checked={s.notifyEventReminders} onChange={(v) => save({ notifyEventReminders: v })} />
      </Section>

      {/* Appearance */}
      <Section title="Appearance" description="Theme syncs across your devices; the rest applies here.">
        <ThemeToggle initialMode={s.themePreference as "light" | "dark" | "system"} />
        <SelectRow
          label="Font size"
          value={s.fontSize}
          options={[
            { value: "small", label: "Small" },
            { value: "medium", label: "Medium" },
            { value: "large", label: "Large" },
          ]}
          onChange={(v) => save({ fontSize: v })}
        />
        <ToggleRow label="Compact view" checked={s.compactView} onChange={(v) => save({ compactView: v })} />
        <label className="flex items-center justify-between gap-4 text-sm">
          <span className="text-gray-700">Accent color <span className="text-gray-400">(optional)</span></span>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={s.accentColor || "#3B2E8C"}
              onChange={(e) => save({ accentColor: e.target.value })}
              className="w-8 h-8 rounded border border-gray-200"
            />
            {s.accentColor && (
              <button type="button" onClick={() => save({ accentColor: "" })} className="text-xs text-gray-400 hover:underline">
                Reset
              </button>
            )}
          </div>
        </label>
      </Section>

      {/* Communication */}
      <Section title="Communication" description="Defaults applied the next time you join a meeting.">
        <ToggleRow label="Camera on by default" checked={s.cameraDefaultOn} onChange={(v) => save({ cameraDefaultOn: v })} />
        <ToggleRow label="Microphone on by default" checked={s.micDefaultOn} onChange={(v) => save({ micDefaultOn: v })} />
        <ToggleRow label="Auto-join audio" checked={s.autoJoinAudio} onChange={(v) => save({ autoJoinAudio: v })} />
        <label className="flex items-center justify-between gap-4 text-sm">
          <span className="text-gray-700">
            Default meeting background <span className="text-gray-400">(label only -- no virtual background rendering yet)</span>
          </span>
          <input
            type="text"
            value={s.defaultMeetingBackground || ""}
            onChange={(e) => save({ defaultMeetingBackground: e.target.value })}
            placeholder="None"
            className="border border-gray-200 rounded-md px-2 py-1.5 text-sm w-32"
          />
        </label>
        <ToggleRow label="Enter key sends chat message" checked={s.chatEnterToSend} onChange={(v) => save({ chatEnterToSend: v })} />
      </Section>

      {/* Language & Region */}
      <Section title="Language & Region">
        <SelectRow
          label="Language"
          value={s.language}
          options={[{ value: "English", label: "English" }, { value: "Swahili", label: "Swahili" }]}
          onChange={(v) => save({ language: v })}
        />
        <label className="flex items-center justify-between gap-4 text-sm">
          <span className="text-gray-700">Time zone</span>
          <input
            type="text"
            value={s.timeZone}
            onChange={(e) => save({ timeZone: e.target.value })}
            className="border border-gray-200 rounded-md px-2 py-1.5 text-sm w-40"
          />
        </label>
        <SelectRow
          label="Date format"
          value={s.dateFormat}
          options={[
            { value: "DD/MM/YYYY", label: "DD/MM/YYYY" },
            { value: "MM/DD/YYYY", label: "MM/DD/YYYY" },
            { value: "YYYY-MM-DD", label: "YYYY-MM-DD" },
          ]}
          onChange={(v) => save({ dateFormat: v })}
        />
        <SelectRow
          label="Time format"
          value={s.timeFormat}
          options={[
            { value: "24h", label: "24-hour" },
            { value: "12h", label: "12-hour" },
          ]}
          onChange={(v) => save({ timeFormat: v })}
        />
      </Section>

      {/* Accessibility */}
      <Section title="Accessibility">
        <ToggleRow label="High contrast" checked={s.highContrast} onChange={(v) => save({ highContrast: v })} />
        <ToggleRow label="Larger text" checked={s.largerText} onChange={(v) => save({ largerText: v })} />
      </Section>

      <DataStorageSection />
      <TwoFactorSection />
      <SecuritySection />
    </>
  );
}

function DataStorageSection() {
  const [usage, setUsage] = useState<{ totalBytes: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [cacheMsg, setCacheMsg] = useState<string | null>(null);

  function formatBytes(bytes: number) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  async function checkStorage() {
    setLoading(true);
    try {
      const res = await fetch("/api/settings/storage");
      setUsage(await res.json());
    } finally {
      setLoading(false);
    }
  }

  return (
    <Section title="Data & Storage">
      <div className="flex items-center justify-between text-sm">
        <span className="text-gray-700">Download my data</span>
        <a
          href="/api/settings/export"
          className="border border-gray-200 rounded-full px-3 py-1.5 text-xs font-medium hover:bg-gray-50"
        >
          Download JSON
        </a>
      </div>

      <div className="flex items-center justify-between text-sm">
        <span className="text-gray-700">Storage usage</span>
        <button
          type="button"
          onClick={checkStorage}
          disabled={loading}
          className="border border-gray-200 rounded-full px-3 py-1.5 text-xs font-medium hover:bg-gray-50 disabled:opacity-60"
        >
          {loading ? "Checking…" : usage ? formatBytes(usage.totalBytes) : "Check usage"}
        </button>
      </div>

      <div className="flex items-center justify-between text-sm">
        <span className="text-gray-700">
          Clear cache <span className="text-gray-400">(this app doesn't cache data locally, so there's nothing to clear)</span>
        </span>
        <button
          type="button"
          onClick={() => {
            setCacheMsg("Nothing to clear.");
            setTimeout(() => setCacheMsg(null), 2000);
          }}
          className="border border-gray-200 rounded-full px-3 py-1.5 text-xs font-medium hover:bg-gray-50"
        >
          {cacheMsg ?? "Clear"}
        </button>
      </div>

      <div className="flex items-center justify-between text-sm">
        <span className="text-gray-700">
          Offline documents <span className="text-gray-400">(not available -- no offline storage in this app)</span>
        </span>
      </div>

      <div className="flex items-center justify-between text-sm">
        <span className="text-gray-700">Saved files management</span>
        <div className="flex gap-2">
          <Link href="/saved" className="border border-gray-200 rounded-full px-3 py-1.5 text-xs font-medium hover:bg-gray-50">
            Saved posts
          </Link>
          <Link href="/documents" className="border border-gray-200 rounded-full px-3 py-1.5 text-xs font-medium hover:bg-gray-50">
            Documents
          </Link>
        </div>
      </div>
    </Section>
  );
}

function TwoFactorSection() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [setup, setSetup] = useState<{ secret: string; qrDataUrl: string } | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/settings/2fa")
      .then((r) => r.json())
      .then((d) => setEnabled(Boolean(d.twoFactorEnabled)))
      .catch(() => setEnabled(false));
  }, []);

  async function startSetup() {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/settings/2fa/setup", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setSetup(data);
    } catch (e: any) {
      setError(e.message || "Couldn't start setup.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmSetup() {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/settings/2fa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setEnabled(true);
      setSetup(null);
      setCode("");
    } catch (e: any) {
      setError(e.message || "Couldn't verify code.");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/settings/2fa/disable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setEnabled(false);
      setCode("");
    } catch (e: any) {
      setError(e.message || "Couldn't disable 2FA.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section title="Two-Factor Authentication" description="A real TOTP-based second factor -- works with any authenticator app (Google Authenticator, Authy, 1Password, etc).">
      {enabled === null ? (
        <p className="text-xs text-gray-400">Loading…</p>
      ) : enabled && !setup ? (
        <>
          <p className="text-sm text-green-700">Two-factor authentication is on.</p>
          <label className="text-xs text-gray-500 block mb-1">Enter a code to turn it off</label>
          <input
            type="text"
            inputMode="numeric"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="123456"
            className="border border-gray-200 rounded-md px-2 py-1.5 text-sm w-32 mb-2"
          />
          {error && <p className="text-xs text-red-600 mb-2">{error}</p>}
          <button
            type="button"
            onClick={disable}
            disabled={busy}
            className="border border-red-200 text-red-600 rounded-full px-4 py-1.5 text-sm font-medium hover:bg-red-50 disabled:opacity-60 w-fit"
          >
            Turn off 2FA
          </button>
        </>
      ) : setup ? (
        <>
          <p className="text-sm text-gray-600 mb-2">Scan this with your authenticator app, then enter the 6-digit code it shows.</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={setup.qrDataUrl} alt="2FA QR code" className="w-40 h-40 border border-gray-200 rounded-lg" />
          <p className="text-[11px] text-gray-400 font-mono break-all">Manual key: {setup.secret}</p>
          <input
            type="text"
            inputMode="numeric"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="123456"
            className="border border-gray-200 rounded-md px-2 py-1.5 text-sm w-32"
          />
          {error && <p className="text-xs text-red-600">{error}</p>}
          <button
            type="button"
            onClick={confirmSetup}
            disabled={busy}
            className="bg-accent text-white rounded-full px-4 py-1.5 text-sm font-medium disabled:opacity-60 w-fit"
          >
            Confirm & turn on
          </button>
        </>
      ) : (
        <>
          <p className="text-sm text-gray-500">Two-factor authentication is off.</p>
          {error && <p className="text-xs text-red-600">{error}</p>}
          <button
            type="button"
            onClick={startSetup}
            disabled={busy}
            className="bg-accent text-white rounded-full px-4 py-1.5 text-sm font-medium disabled:opacity-60 w-fit"
          >
            Set up 2FA
          </button>
        </>
      )}
    </Section>
  );
}

function SecuritySection() {
  const [devices, setDevices] = useState<
    { device: string; lastSeen: string; ipAddress: string | null; count: number; trusted: boolean }[] | null
  >(null);
  const [logins, setLogins] = useState<{ device: string; ipAddress: string | null; createdAt: string }[] | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/settings/security/devices").then((r) => r.json()).then(setDevices).catch(() => setDevices([]));
    fetch("/api/settings/security/logins").then((r) => r.json()).then(setLogins).catch(() => setLogins([]));
  }, []);

  async function toggleTrust(device: string, trusted: boolean) {
    setDevices((prev) => prev?.map((d) => (d.device === device ? { ...d, trusted } : d)) ?? prev);
    await fetch("/api/settings/security/devices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ device, trusted }),
    });
  }

  async function signOutAll() {
    setSigningOut(true);
    try {
      await fetch("/api/settings/security/sign-out-all", { method: "POST" });
      await signOut({ callbackUrl: "/signin" });
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <Section title="Security" description="Login history and active devices are real -- built from actual sign-in events, not sample data.">
      <div>
        <p className="text-xs font-medium text-gray-500 mb-2">Active devices</p>
        {devices === null ? (
          <p className="text-xs text-gray-400">Loading…</p>
        ) : devices.length === 0 ? (
          <p className="text-xs text-gray-400">No sign-ins recorded yet.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {devices.map((d) => (
              <div key={d.device} className="flex items-center justify-between text-sm border border-gray-100 rounded-lg px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate">{d.device}</p>
                  <p className="text-[11px] text-gray-400">
                    Last seen {new Date(d.lastSeen).toLocaleString()} · {d.count} sign-in{d.count === 1 ? "" : "s"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleTrust(d.device, !d.trusted)}
                  className={`text-xs rounded-full px-3 py-1 font-medium shrink-0 ${
                    d.trusted ? "bg-green-50 text-green-700" : "border border-gray-200 text-gray-500 hover:bg-gray-50"
                  }`}
                >
                  {d.trusted ? "Trusted" : "Trust device"}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <p className="text-xs font-medium text-gray-500 mb-2 mt-2">Login history</p>
        {logins === null ? (
          <p className="text-xs text-gray-400">Loading…</p>
        ) : logins.length === 0 ? (
          <p className="text-xs text-gray-400">No sign-ins recorded yet.</p>
        ) : (
          <div className="flex flex-col gap-1 max-h-48 overflow-y-auto">
            {logins.map((l, i) => (
              <div key={i} className="flex items-center justify-between text-xs text-gray-500 py-1 border-b border-gray-50 last:border-0">
                <span>{l.device}{l.ipAddress ? ` · ${l.ipAddress}` : ""}</span>
                <span>{new Date(l.createdAt).toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="pt-2 border-t border-gray-100">
        <p className="text-xs font-medium text-gray-500 mb-2">Sessions</p>
        <button
          type="button"
          onClick={signOutAll}
          disabled={signingOut}
          className="border border-red-200 text-red-600 rounded-full px-4 py-1.5 text-sm font-medium hover:bg-red-50 disabled:opacity-60 w-fit"
        >
          {signingOut ? "Signing out…" : "Sign out of all devices"}
        </button>
        {msg && <p className="text-xs text-gray-400 mt-1">{msg}</p>}
      </div>
    </Section>
  );
}
