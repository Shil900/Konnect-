"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type VehicleOption = { id: string; regNumber: string; make: string; model: string; odometer: number };
type DriverOption = { id: string; name: string; licenseNumber: string };
type AuthorizerRow = { staffNumber: string; name: string; designation: string };

// Opens a new E-Ticket -- the digital "Transport - Daily Work Ticket".
// Mirrors the paper form's header: vehicle, department, ticket no,
// section, area/district, the numbered driver roster (up to 10, same as
// the paper form), and the authorizing officers table. Previous W.T. No.
// and the starting odometer reading are set server-side, not typed in.
export default function NewETicketForm({ vehicles, drivers }: { vehicles: VehicleOption[]; drivers: DriverOption[] }) {
  const router = useRouter();

  const [vehicleId, setVehicleId] = useState(vehicles[0]?.id ?? "");
  const [department, setDepartment] = useState("");
  const [ticketNo, setTicketNo] = useState("");
  const [section, setSection] = useState("Transport");
  const [area, setArea] = useState("");
  const [district, setDistrict] = useState("");
  const [driverIds, setDriverIds] = useState<string[]>([]);
  const [authorizers, setAuthorizers] = useState<AuthorizerRow[]>([{ staffNumber: "", name: "", designation: "" }]);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function toggleDriver(id: string) {
    setDriverIds((prev) => (prev.includes(id) ? prev.filter((d) => d !== id) : prev.length >= 10 ? prev : [...prev, id]));
  }

  function updateAuthorizer(i: number, field: keyof AuthorizerRow, value: string) {
    setAuthorizers((prev) => prev.map((a, idx) => (idx === i ? { ...a, [field]: value } : a)));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!vehicleId || !department.trim() || !ticketNo.trim() || driverIds.length === 0 || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/fleet/eticket", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vehicleId,
          department: department.trim(),
          ticketNo: ticketNo.trim(),
          section: section.trim() || "Transport",
          area: area.trim() || undefined,
          district: district.trim() || undefined,
          driverIds,
          authorizers: authorizers.filter((a) => a.name.trim()),
          notes: notes.trim() || undefined,
        }),
      });
      if (res.ok) {
        const saved = await res.json();
        router.push(`/fleet/eticket/${saved.id}`);
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Couldn't open that ticket.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (vehicles.length === 0) {
    return (
      <div className="w-full max-w-lg bg-white border border-gray-200 rounded-2xl p-6 text-sm text-gray-500">
        Register a vehicle first before opening an E-Ticket.
      </div>
    );
  }

  return (
    <div className="w-full max-w-lg bg-white border border-gray-200 rounded-2xl p-6">
      <h1 className="text-lg font-semibold mb-1">Open an E-Ticket</h1>
      <p className="text-sm text-gray-500 mb-5">Transport - Daily Work Ticket, opened for a vehicle at the start of the month.</p>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <label className="text-sm text-gray-600 block mb-1">Vehicle</label>
          <select
            required
            value={vehicleId}
            onChange={(e) => setVehicleId(e.target.value)}
            className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm bg-white"
          >
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.regNumber} -- {v.make} {v.model} ({v.odometer.toLocaleString("en-KE")} km)
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-sm text-gray-600 block mb-1">Department</label>
            <input
              type="text"
              required
              placeholder="e.g. Energy"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-sm text-gray-600 block mb-1">Ticket No.</label>
            <input
              type="text"
              required
              placeholder="e.g. 2"
              value={ticketNo}
              onChange={(e) => setTicketNo(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="text-sm text-gray-600 block mb-1">Section</label>
            <input
              type="text"
              value={section}
              onChange={(e) => setSection(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-sm text-gray-600 block mb-1">Area (optional)</label>
            <input
              type="text"
              placeholder="e.g. Western"
              value={area}
              onChange={(e) => setArea(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-sm text-gray-600 block mb-1">District (optional)</label>
            <input
              type="text"
              placeholder="e.g. West Pokot"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="text-sm text-gray-600 block mb-1">
            Assigned drivers ({driverIds.length}/10) -- numbered in the order selected
          </label>
          {drivers.length === 0 ? (
            <p className="text-xs text-gray-400">No active drivers to assign. Add one first.</p>
          ) : (
            <div className="border border-gray-200 rounded-md divide-y divide-gray-100 max-h-48 overflow-y-auto">
              {drivers.map((d) => {
                const slot = driverIds.indexOf(d.id);
                return (
                  <label key={d.id} className="flex items-center gap-2 px-3 py-2 text-sm cursor-pointer hover:bg-gray-50">
                    <input type="checkbox" checked={slot !== -1} onChange={() => toggleDriver(d.id)} className="shrink-0" />
                    {slot !== -1 && (
                      <span className="w-5 h-5 rounded-full bg-[#3B2E8C]/10 text-[#3B2E8C] text-xs flex items-center justify-center font-semibold shrink-0">
                        {slot + 1}
                      </span>
                    )}
                    <span className="truncate">
                      {d.name} <span className="text-gray-400">· {d.licenseNumber}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        <div>
          <label className="text-sm text-gray-600 block mb-1">Authorizing officers</label>
          <div className="flex flex-col gap-2">
            {authorizers.map((a, i) => (
              <div key={i} className="grid grid-cols-[1fr_1.4fr_1fr_auto] gap-2">
                <input
                  type="text"
                  placeholder="Staff No."
                  value={a.staffNumber}
                  onChange={(e) => updateAuthorizer(i, "staffNumber", e.target.value)}
                  className="border border-gray-200 rounded-md px-2 py-1.5 text-xs"
                />
                <input
                  type="text"
                  placeholder="Name"
                  value={a.name}
                  onChange={(e) => updateAuthorizer(i, "name", e.target.value)}
                  className="border border-gray-200 rounded-md px-2 py-1.5 text-xs"
                />
                <input
                  type="text"
                  placeholder="Designation"
                  value={a.designation}
                  onChange={(e) => updateAuthorizer(i, "designation", e.target.value)}
                  className="border border-gray-200 rounded-md px-2 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => setAuthorizers((prev) => prev.filter((_, idx) => idx !== i))}
                  className="text-gray-400 hover:text-red-600 text-sm px-1"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setAuthorizers((prev) => [...prev, { staffNumber: "", name: "", designation: "" }])}
            className="text-xs text-[#3B2E8C] hover:underline mt-1.5"
          >
            + Add another officer
          </button>
        </div>

        <div>
          <label className="text-sm text-gray-600 block mb-1">Notes (optional)</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm resize-y"
          />
        </div>

        {error && <p className="text-xs text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={submitting || !vehicleId || !department.trim() || !ticketNo.trim() || driverIds.length === 0}
          className="bg-gradient-to-br from-[#3B2E8C] to-[#F2941D] text-white rounded-full py-2.5 text-sm font-semibold disabled:opacity-50 self-start px-6"
        >
          {submitting ? "Opening..." : "Open E-Ticket"}
        </button>
      </form>
    </div>
  );
}
