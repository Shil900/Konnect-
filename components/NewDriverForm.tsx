"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const STATUSES = ["active", "inactive", "suspended"];

type Driver = {
  id: string;
  name: string;
  licenseNumber: string;
  licenseClass: string | null;
  licenseExpiry: string | Date | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  status: string;
  hireDate: string | Date | null;
  notes: string | null;
};

function toDateInput(value: string | Date | null | undefined) {
  if (!value) return "";
  return new Date(value).toISOString().slice(0, 10);
}

export default function NewDriverForm({ driver }: { driver?: Driver }) {
  const router = useRouter();
  const isEdit = Boolean(driver);

  const [name, setName] = useState(driver?.name ?? "");
  const [licenseNumber, setLicenseNumber] = useState(driver?.licenseNumber ?? "");
  const [licenseClass, setLicenseClass] = useState(driver?.licenseClass ?? "");
  const [licenseExpiry, setLicenseExpiry] = useState(toDateInput(driver?.licenseExpiry));
  const [phone, setPhone] = useState(driver?.phone ?? "");
  const [email, setEmail] = useState(driver?.email ?? "");
  const [address, setAddress] = useState(driver?.address ?? "");
  const [status, setStatus] = useState(driver?.status ?? "active");
  const [hireDate, setHireDate] = useState(toDateInput(driver?.hireDate));
  const [notes, setNotes] = useState(driver?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !licenseNumber.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(isEdit ? `/api/fleet/drivers/${driver!.id}` : "/api/fleet/drivers", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          licenseNumber: licenseNumber.trim(),
          licenseClass: licenseClass || undefined,
          licenseExpiry: licenseExpiry || undefined,
          phone: phone.trim() || undefined,
          email: email.trim() || undefined,
          address: address.trim() || undefined,
          status,
          hireDate: hireDate || undefined,
          notes: notes.trim() || undefined,
        }),
      });
      if (res.ok) {
        const saved = await res.json();
        router.push(`/fleet/drivers/${saved.id}`);
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Couldn't save that driver.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-lg bg-white border border-gray-200 rounded-2xl p-6">
      <h1 className="text-lg font-semibold mb-1">{isEdit ? "Edit driver" : "Add a driver"}</h1>
      <p className="text-sm text-gray-500 mb-5">
        {isEdit ? "Update this driver's profile." : "Add a driver to the fleet roster."}
      </p>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <label className="text-sm text-gray-600 block mb-1">Full name</label>
          <input
            type="text"
            required
            placeholder="e.g. John Kamau"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-sm text-gray-600 block mb-1">License number</label>
            <input
              type="text"
              required
              placeholder="e.g. DL-4521190"
              value={licenseNumber}
              onChange={(e) => setLicenseNumber(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm uppercase"
            />
          </div>
          <div>
            <label className="text-sm text-gray-600 block mb-1">License class (optional)</label>
            <input
              type="text"
              placeholder="e.g. Class C"
              value={licenseClass}
              onChange={(e) => setLicenseClass(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-sm text-gray-600 block mb-1">License expiry (optional)</label>
            <input
              type="date"
              value={licenseExpiry}
              onChange={(e) => setLicenseExpiry(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-sm text-gray-600 block mb-1">Hire date (optional)</label>
            <input
              type="date"
              value={hireDate}
              onChange={(e) => setHireDate(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-sm text-gray-600 block mb-1">Phone (optional)</label>
            <input
              type="text"
              placeholder="e.g. +254 700 000000"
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

        <div>
          <label className="text-sm text-gray-600 block mb-1">Address (optional)</label>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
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
          disabled={submitting || !name.trim() || !licenseNumber.trim()}
          className="bg-gradient-to-br from-[#3B2E8C] to-[#F2941D] text-white rounded-full py-2.5 text-sm font-semibold disabled:opacity-50 self-start px-6"
        >
          {submitting ? "Saving..." : isEdit ? "Save changes" : "Add driver"}
        </button>
      </form>
    </div>
  );
}
