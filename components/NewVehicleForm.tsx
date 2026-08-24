"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const TYPES = ["Truck", "Bus", "Van", "Pickup", "Trailer", "Car", "Motorcycle"];
const STATUSES = ["active", "maintenance", "inactive"];

type DriverOption = { id: string; name: string };

type Vehicle = {
  id: string;
  regNumber: string;
  make: string;
  model: string;
  year: number | null;
  type: string | null;
  capacityTons: number | null;
  status: string;
  odometer: number;
  nextServiceOdometer: number | null;
  assignedDriverId: string | null;
  notes: string | null;
};

// Handles both "register a new vehicle" and "edit an existing one" --
// passing `vehicle` switches it to edit mode (PATCH instead of POST) so
// the create and edit pages can share one form.
export default function NewVehicleForm({ drivers, vehicle }: { drivers: DriverOption[]; vehicle?: Vehicle }) {
  const router = useRouter();
  const isEdit = Boolean(vehicle);

  const [regNumber, setRegNumber] = useState(vehicle?.regNumber ?? "");
  const [make, setMake] = useState(vehicle?.make ?? "");
  const [model, setModel] = useState(vehicle?.model ?? "");
  const [year, setYear] = useState(vehicle?.year?.toString() ?? "");
  const [type, setType] = useState(vehicle?.type ?? "");
  const [capacityTons, setCapacityTons] = useState(vehicle?.capacityTons?.toString() ?? "");
  const [status, setStatus] = useState(vehicle?.status ?? "active");
  const [odometer, setOdometer] = useState(vehicle?.odometer?.toString() ?? "0");
  const [nextServiceOdometer, setNextServiceOdometer] = useState(vehicle?.nextServiceOdometer?.toString() ?? "");
  const [assignedDriverId, setAssignedDriverId] = useState(vehicle?.assignedDriverId ?? "");
  const [notes, setNotes] = useState(vehicle?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!regNumber.trim() || !make.trim() || !model.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(isEdit ? `/api/fleet/vehicles/${vehicle!.id}` : "/api/fleet/vehicles", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          regNumber: regNumber.trim(),
          make: make.trim(),
          model: model.trim(),
          year: year || undefined,
          type: type || undefined,
          capacityTons: capacityTons || undefined,
          status,
          odometer: odometer || 0,
          nextServiceOdometer: nextServiceOdometer || null,
          assignedDriverId: assignedDriverId || null,
          notes: notes.trim() || undefined,
        }),
      });
      if (res.ok) {
        const saved = await res.json();
        router.push(`/fleet/vehicles/${saved.id}`);
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Couldn't save that vehicle.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-lg bg-white border border-gray-200 rounded-2xl p-6">
      <h1 className="text-lg font-semibold mb-1">{isEdit ? "Edit vehicle" : "Register a vehicle"}</h1>
      <p className="text-sm text-gray-500 mb-5">
        {isEdit ? "Update this vehicle's details." : "Add a truck, bus, van, or other fleet vehicle."}
      </p>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-sm text-gray-600 block mb-1">Registration number</label>
            <input
              type="text"
              required
              placeholder="e.g. KDA 123A"
              value={regNumber}
              onChange={(e) => setRegNumber(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm uppercase"
            />
          </div>
          <div>
            <label className="text-sm text-gray-600 block mb-1">Type</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm bg-white"
            >
              <option value="">Select a type</option>
              {TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-sm text-gray-600 block mb-1">Make</label>
            <input
              type="text"
              required
              placeholder="e.g. Isuzu"
              value={make}
              onChange={(e) => setMake(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-sm text-gray-600 block mb-1">Model</label>
            <input
              type="text"
              required
              placeholder="e.g. FRR"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="text-sm text-gray-600 block mb-1">Year</label>
            <input
              type="number"
              placeholder="2020"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-sm text-gray-600 block mb-1">Capacity (tons)</label>
            <input
              type="number"
              step="0.1"
              placeholder="e.g. 5"
              value={capacityTons}
              onChange={(e) => setCapacityTons(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-sm text-gray-600 block mb-1">Odometer (km)</label>
            <input
              type="number"
              step="0.1"
              value={odometer}
              onChange={(e) => setOdometer(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="text-sm text-gray-600 block mb-1">Next service due at (km, optional)</label>
          <input
            type="number"
            step="0.1"
            placeholder="e.g. 300000"
            value={nextServiceOdometer}
            onChange={(e) => setNextServiceOdometer(e.target.value)}
            className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
          />
          <p className="text-xs text-gray-400 mt-1">Powers the "km to next service" report</p>
        </div>

        <div className="grid grid-cols-2 gap-3">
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
            <label className="text-sm text-gray-600 block mb-1">Assigned driver (optional)</label>
            <select
              value={assignedDriverId}
              onChange={(e) => setAssignedDriverId(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm bg-white"
            >
              <option value="">Unassigned</option>
              {drivers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="text-sm text-gray-600 block mb-1">Notes (optional)</label>
          <textarea
            rows={3}
            placeholder="Anything else worth recording about this vehicle"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm resize-y"
          />
        </div>

        {error && <p className="text-xs text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={submitting || !regNumber.trim() || !make.trim() || !model.trim()}
          className="bg-gradient-to-br from-[#3B2E8C] to-[#F2941D] text-white rounded-full py-2.5 text-sm font-semibold disabled:opacity-50 self-start px-6"
        >
          {submitting ? "Saving..." : isEdit ? "Save changes" : "Register vehicle"}
        </button>
      </form>
    </div>
  );
}
