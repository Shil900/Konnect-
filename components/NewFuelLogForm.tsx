"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type VehicleOption = { id: string; regNumber: string; make: string; model: string };
type DriverOption = { id: string; name: string };

function todayInput() {
  return new Date().toISOString().slice(0, 10);
}

// Logs a single fill-up against a vehicle. totalCost is computed
// server-side from liters x price/liter (shown live here too so the
// person filling this in can sanity-check it before submitting) -- this
// is the raw data every month-end dashboard figure is derived from.
export default function NewFuelLogForm({
  vehicles,
  drivers,
  defaultVehicleId,
}: {
  vehicles: VehicleOption[];
  drivers: DriverOption[];
  defaultVehicleId?: string;
}) {
  const router = useRouter();

  const [vehicleId, setVehicleId] = useState(defaultVehicleId ?? vehicles[0]?.id ?? "");
  const [driverId, setDriverId] = useState("");
  const [date, setDate] = useState(todayInput());
  const [liters, setLiters] = useState("");
  const [pricePerLiter, setPricePerLiter] = useState("");
  const [odometerReading, setOdometerReading] = useState("");
  const [station, setStation] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const totalCost = useMemo(() => {
    const l = parseFloat(liters);
    const p = parseFloat(pricePerLiter);
    if (!l || !p) return null;
    return Math.round(l * p * 100) / 100;
  }, [liters, pricePerLiter]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!vehicleId || !date || !liters || !pricePerLiter || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/fleet/fuel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vehicleId,
          driverId: driverId || undefined,
          date,
          liters,
          pricePerLiter,
          odometerReading: odometerReading || undefined,
          station: station.trim() || undefined,
          notes: notes.trim() || undefined,
        }),
      });
      if (res.ok) {
        router.push("/fleet/fuel");
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Couldn't log that fill-up.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (vehicles.length === 0) {
    return (
      <div className="w-full max-w-lg bg-white border border-gray-200 rounded-2xl p-6 text-sm text-gray-500">
        Register a vehicle first before logging fuel.
      </div>
    );
  }

  return (
    <div className="w-full max-w-lg bg-white border border-gray-200 rounded-2xl p-6">
      <h1 className="text-lg font-semibold mb-1">Log a fuel fill-up</h1>
      <p className="text-sm text-gray-500 mb-5">Every fill-up here feeds directly into this month's fleet dashboard.</p>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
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
                  {v.regNumber} -- {v.make} {v.model}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-sm text-gray-600 block mb-1">Driver (optional)</label>
            <select
              value={driverId}
              onChange={(e) => setDriverId(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm bg-white"
            >
              <option value="">Not specified</option>
              {drivers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="text-sm text-gray-600 block mb-1">Fill-up date</label>
          <input
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-sm text-gray-600 block mb-1">Liters</label>
            <input
              type="number"
              step="0.01"
              required
              placeholder="e.g. 45"
              value={liters}
              onChange={(e) => setLiters(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-sm text-gray-600 block mb-1">Price per liter (KES)</label>
            <input
              type="number"
              step="0.01"
              required
              placeholder="e.g. 180"
              value={pricePerLiter}
              onChange={(e) => setPricePerLiter(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
            />
          </div>
        </div>

        {totalCost !== null && (
          <p className="text-sm text-gray-600 -mt-2">
            Total cost: <span className="font-semibold">KES {totalCost.toLocaleString("en-KE")}</span>
          </p>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-sm text-gray-600 block mb-1">Odometer reading (km, optional)</label>
            <input
              type="number"
              step="0.1"
              value={odometerReading}
              onChange={(e) => setOdometerReading(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-sm text-gray-600 block mb-1">Station (optional)</label>
            <input
              type="text"
              placeholder="e.g. Shell Upper Hill"
              value={station}
              onChange={(e) => setStation(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
            />
          </div>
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
          disabled={submitting || !vehicleId || !date || !liters || !pricePerLiter}
          className="bg-gradient-to-br from-[#3B2E8C] to-[#F2941D] text-white rounded-full py-2.5 text-sm font-semibold disabled:opacity-50 self-start px-6"
        >
          {submitting ? "Logging..." : "Log fill-up"}
        </button>
      </form>
    </div>
  );
}
