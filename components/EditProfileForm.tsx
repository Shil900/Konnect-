"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import EditableAvatar from "./EditableAvatar";

type Initial = {
  name: string;
  title: string;
  team: string;
  station: string;
  phone: string;
  bio: string;
  avatarUrl: string;
  avatarInitials: string;
  skills: string;
  certifications: string;
};

export default function EditProfileForm({
  userId,
  initial,
  readOnly,
}: {
  userId: string;
  initial: Initial;
  readOnly: { email: string; staffNumber: string | null; supervisorName: string | null };
}) {
  const router = useRouter();
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function set<K extends keyof Initial>(key: K, value: Initial[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        router.push(`/profile/${userId}`);
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Couldn't save your profile.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      <section className="bg-white border border-gray-200 rounded-2xl p-5">
        <h2 className="text-sm font-semibold mb-4">Photo</h2>
        <div className="flex items-center gap-4">
          <EditableAvatar
            url={form.avatarUrl || null}
            initials={form.avatarInitials}
            size={64}
            textSize="text-lg"
            onUploaded={(url) => set("avatarUrl", url)}
          />
          <p className="text-xs text-gray-500">
            Tap your photo to pick a new one from your device -- it saves right away, no separate step needed.
          </p>
        </div>
        <div className="mt-4">
          <label className="text-sm text-gray-600 block mb-1">
            Fallback initials <span className="text-gray-400">(shown when there's no photo)</span>
          </label>
          <input
            type="text"
            maxLength={3}
            value={form.avatarInitials}
            onChange={(e) => set("avatarInitials", e.target.value.toUpperCase())}
            className="w-24 border border-gray-200 rounded-md px-3 py-2 text-sm uppercase"
          />
        </div>
      </section>

      <section className="bg-white border border-gray-200 rounded-2xl p-5">
        <h2 className="text-sm font-semibold mb-4">Basic info</h2>
        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2">
            <label className="text-sm text-gray-600 block mb-1">Full name</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-sm text-gray-600 block mb-1">Job title</label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => set("title", e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-sm text-gray-600 block mb-1">Department / team</label>
            <input
              type="text"
              value={form.team}
              onChange={(e) => set("team", e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-sm text-gray-600 block mb-1">Station / location</label>
            <input
              type="text"
              value={form.station}
              onChange={(e) => set("station", e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-sm text-gray-600 block mb-1">Phone</label>
            <input
              type="tel"
              value={form.phone}
              onChange={(e) => set("phone", e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
            />
          </div>
          <div className="col-span-2">
            <label className="text-sm text-gray-600 block mb-1">Bio</label>
            <textarea
              rows={3}
              value={form.bio}
              onChange={(e) => set("bio", e.target.value)}
              placeholder="A short line about what you do at KenGen"
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm resize-y"
            />
          </div>
        </div>
      </section>

      <section className="bg-white border border-gray-200 rounded-2xl p-5">
        <h2 className="text-sm font-semibold mb-4">Skills &amp; certifications</h2>
        <div className="flex flex-col gap-4">
          <div>
            <label className="text-sm text-gray-600 block mb-1">
              Skills <span className="text-gray-400">(comma-separated)</span>
            </label>
            <input
              type="text"
              value={form.skills}
              onChange={(e) => set("skills", e.target.value)}
              placeholder="SCADA, Turbine Vibration Analysis, Reservoir Engineering"
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-sm text-gray-600 block mb-1">
              Certifications <span className="text-gray-400">(comma-separated)</span>
            </label>
            <input
              type="text"
              value={form.certifications}
              onChange={(e) => set("certifications", e.target.value)}
              placeholder="NEBOSH International General Certificate"
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
            />
          </div>
        </div>
      </section>

      <section className="bg-gray-50 rounded-2xl p-5">
        <h2 className="text-sm font-semibold mb-3 text-gray-600">
          Managed by IT / HR <span className="font-normal text-gray-400">(not editable here)</span>
        </h2>
        <div className="grid grid-cols-2 gap-3 text-sm text-gray-500">
          <div>
            <span className="text-gray-400 block text-xs">Work email</span>
            {readOnly.email}
          </div>
          {readOnly.staffNumber && (
            <div>
              <span className="text-gray-400 block text-xs">Staff number</span>
              {readOnly.staffNumber}
            </div>
          )}
          {readOnly.supervisorName && (
            <div>
              <span className="text-gray-400 block text-xs">Supervisor</span>
              {readOnly.supervisorName}
            </div>
          )}
        </div>
      </section>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={saving || !form.name.trim()}
          className="bg-accent text-white rounded-full px-6 py-2.5 text-sm font-semibold disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save changes"}
        </button>
        <button
          type="button"
          onClick={() => router.back()}
          className="text-sm text-gray-500 hover:text-gray-700"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
