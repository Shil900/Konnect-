"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const KINDS = [
  { value: "department", label: "Department" },
  { value: "station", label: "Power station" },
  { value: "interest", label: "Interest group" },
  { value: "affinity", label: "Affinity group (e.g. Y-GEN, Blue/Pink Energy)" },
];

// Admin-only group creation. Eligibility (age range / gender) is entirely
// optional -- leave it blank for an open group anyone can join, or set it
// for something like Y-GEN (max age) or Blue/Pink Energy (gender).
export default function NewGroupForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [kind, setKind] = useState("interest");
  const [description, setDescription] = useState("");
  const [minAge, setMinAge] = useState("");
  const [maxAge, setMaxAge] = useState("");
  const [genderRestriction, setGenderRestriction] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          kind,
          description: description.trim() || undefined,
          minAge: minAge || undefined,
          maxAge: maxAge || undefined,
          genderRestriction: genderRestriction || undefined,
          isPublic,
        }),
      });
      if (res.ok) {
        const group = await res.json();
        router.push(`/groups/${group.id}`);
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Couldn't create that group.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-lg bg-white border border-gray-200 rounded-2xl p-6">
      <h1 className="text-lg font-semibold mb-1">Create a group</h1>
      <p className="text-sm text-gray-500 mb-5">
        Only admins can create groups. Set an age range and/or gender restriction if this one --
        like Y-GEN or Blue/Pink Energy -- is only open to a specific set of employees.
      </p>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <label className="text-sm text-gray-600 block mb-1">Name</label>
          <input
            type="text"
            required
            placeholder="e.g. Y-GEN"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="text-sm text-gray-600 block mb-1">Type</label>
          <select value={kind} onChange={(e) => setKind(e.target.value)} className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm bg-white">
            {KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-sm text-gray-600 block mb-1">Description (optional)</label>
          <textarea
            rows={3}
            placeholder="What's this group for?"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm resize-y"
          />
        </div>

        <div className="border-t border-gray-100 pt-3">
          <p className="text-sm font-medium mb-2">Eligibility (optional)</p>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs text-gray-500 block mb-1">Min age</label>
              <input
                type="number"
                min={0}
                value={minAge}
                onChange={(e) => setMinAge(e.target.value)}
                className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs text-gray-500 block mb-1">Under age</label>
              <input
                type="number"
                min={0}
                placeholder="e.g. 33"
                value={maxAge}
                onChange={(e) => setMaxAge(e.target.value)}
                className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs text-gray-500 block mb-1">Gender</label>
              <select
                value={genderRestriction}
                onChange={(e) => setGenderRestriction(e.target.value)}
                className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm bg-white"
              >
                <option value="">Anyone</option>
                <option value="male">Male only</option>
                <option value="female">Female only</option>
              </select>
            </div>
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm text-gray-600">
          <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} className="rounded" />
          Public (visible to everyone on the Groups page)
        </label>

        {error && <p className="text-xs text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={submitting || !name.trim()}
          className="bg-gradient-to-br from-[#3B2E8C] to-[#F2941D] text-white rounded-full py-2.5 text-sm font-semibold disabled:opacity-50 self-start px-6"
        >
          {submitting ? "Creating..." : "Create group"}
        </button>
      </form>
    </div>
  );
}
