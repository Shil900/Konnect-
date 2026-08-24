"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const POSITIONS = ["Fleet Manager", "Transport Officer", "Operations Manager", "Logistics Coordinator"];
const STATUSES = ["active", "inactive"];

type Manager = {
  id: string;
  name: string;
  position: string | null;
  department: string | null;
  phone: string | null;
  email: string | null;
  employeeId: string | null;
  status: string;
  notes: string | null;
};

// Fleet management staff profile -- fleet managers, transport officers,
// operations supervisors who run the fleet day-to-day.
export default function NewManagerForm({ manager }: { manager?: Manager }) {
  const router = useRouter();
  const isEdit = Boolean(manager);

  const [name, setName] = useState(manager?.name ?? "");
  const [position, setPosition] = useState(manager?.position ?? "");
  const [department, setDepartment] = useState(manager?.department ?? "");
  const [phone, setPhone] = useState(manager?.phone ?? "");
  const [email, setEmail] = useState(manager?.email ?? "");
  const [employeeId, setEmployeeId] = useState(manager?.employeeId ?? "");
  const [status, setStatus] = useState(manager?.status ?? "active");
  const [notes, setNotes] = useState(manager?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(isEdit ? `/api/fleet/managers/${manager!.id}` : "/api/fleet/managers", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          position: position || undefined,
          department: department.trim() || undefined,
          phone: phone.trim() || undefined,
          email: email.trim() || undefined,
          employeeId: employeeId.trim() || undefined,
          status,
          notes: notes.trim() || undefined,
        }),
      });
      if (res.ok) {
        const saved = await res.json();
        router.push(`/fleet/managers/${saved.id}`);
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Couldn't save that profile.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-lg bg-white border border-gray-200 rounded-2xl p-6">
      <h1 className="text-lg font-semibold mb-1">{isEdit ? "Edit management profile" : "Add a management profile"}</h1>
      <p className="text-sm text-gray-500 mb-5">
        {isEdit ? "Update this fleet manager's details." : "Fleet managers, transport officers, and operations staff who run the fleet."}
      </p>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <label className="text-sm text-gray-600 block mb-1">Full name</label>
          <input
            type="text"
            required
            placeholder="e.g. Grace Achieng"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-sm text-gray-600 block mb-1">Position</label>
            <select
              value={position}
              onChange={(e) => setPosition(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm bg-white"
            >
              <option value="">Select a position</option>
              {POSITIONS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-sm text-gray-600 block mb-1">Department (optional)</label>
            <input
              type="text"
              placeholder="e.g. Transport & Logistics"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-sm text-gray-600 block mb-1">Phone (optional)</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-sm text-gray-600 block mb-1">Email (optional)</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-sm text-gray-600 block mb-1">Employee ID (optional)</label>
            <input
              type="text"
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-sm text-gray-600 block mb-1">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm bg-white capitalize"
            >
              {STATUSES.map((s) => (
                <option key={s} value={s} className="capitalize">
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="text-sm text-gray-600 block mb-1">Notes (optional)</label>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm resize-y"
          />
        </div>

        {error && <p className="text-xs text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={submitting || !name.trim()}
          className="bg-gradient-to-br from-[#3B2E8C] to-[#F2941D] text-white rounded-full py-2.5 text-sm font-semibold disabled:opacity-50 self-start px-6"
        >
          {submitting ? "Saving..." : isEdit ? "Save changes" : "Add profile"}
        </button>
      </form>
    </div>
  );
}
