"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type TicketDriver = { driverId: string; name: string; slotNo: number };

function todayInput() {
  return new Date().toISOString().slice(0, 10);
}

// Paper form columns (1)-(15), one row per journey. speedoReadingEnd is
// the only reading typed in -- kilometresOfJourney is computed
// server-side from it, so the hint here is just to help whoever's
// filling this in sanity-check the number before submitting.
export default function NewETicketEntryForm({
  eTicketId,
  ticketDrivers,
  lastKnownReading,
}: {
  eTicketId: string;
  ticketDrivers: TicketDriver[];
  lastKnownReading: number;
}) {
  const router = useRouter();

  const [date, setDate] = useState(todayInput());
  const [driverId, setDriverId] = useState(ticketDrivers[0]?.driverId ?? "");
  const [journeyDetails, setJourneyDetails] = useState("");
  const [authorizedBy, setAuthorizedBy] = useState("");
  const [oilDrawn, setOilDrawn] = useState("");
  const [fuelDrawn, setFuelDrawn] = useState("");
  const [lpoNo, setLpoNo] = useState("");
  const [timeOut, setTimeOut] = useState("");
  const [timeIn, setTimeIn] = useState("");
  const [speedoReadingEnd, setSpeedoReadingEnd] = useState("");
  const [costCentre, setCostCentre] = useState("");
  const [workflowNo, setWorkflowNo] = useState("");
  const [postingNo, setPostingNo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const km = speedoReadingEnd ? Math.max(0, parseFloat(speedoReadingEnd) - lastKnownReading) : null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!date || !journeyDetails.trim() || !speedoReadingEnd || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/fleet/eticket/${eTicketId}/entries`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date,
          driverId: driverId || undefined,
          journeyDetails: journeyDetails.trim(),
          authorizedBy: authorizedBy.trim() || undefined,
          oilDrawn: oilDrawn || undefined,
          fuelDrawn: fuelDrawn || undefined,
          lpoNo: lpoNo.trim() || undefined,
          timeOut: timeOut || undefined,
          timeIn: timeIn || undefined,
          speedoReadingEnd,
          costCentre: costCentre.trim() || undefined,
          workflowNo: workflowNo.trim() || undefined,
          postingNo: postingNo.trim() || undefined,
        }),
      });
      if (res.ok) {
        router.refresh();
        setJourneyDetails("");
        setOilDrawn("");
        setFuelDrawn("");
        setLpoNo("");
        setTimeOut("");
        setTimeIn("");
        setSpeedoReadingEnd("");
        setCostCentre("");
        setWorkflowNo("");
        setPostingNo("");
        setAuthorizedBy("");
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Couldn't log that journey.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="bg-white border border-gray-200 rounded-2xl p-5">
      <p className="text-sm font-semibold mb-3">Log a journey</p>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-gray-500 block mb-1">Date</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="text-xs text-gray-500 block mb-1">Driver</label>
            <select
              value={driverId}
              onChange={(e) => setDriverId(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-1.5 text-sm bg-white"
            >
              <option value="">Not specified</option>
              {ticketDrivers.map((d) => (
                <option key={d.driverId} value={d.driverId}>
                  {d.slotNo}. {d.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="text-xs text-gray-500 block mb-1">Journey details / route</label>
          <input
            type="text"
            required
            placeholder="e.g. Turkwel - Kitale - Turkwel"
            value={journeyDetails}
            onChange={(e) => setJourneyDetails(e.target.value)}
            className="w-full border border-gray-200 rounded-md px-3 py-1.5 text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-gray-500 block mb-1">Time out</label>
            <input
              type="time"
              value={timeOut}
              onChange={(e) => setTimeOut(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="text-xs text-gray-500 block mb-1">Time in</label>
            <input
              type="time"
              value={timeIn}
              onChange={(e) => setTimeIn(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-1.5 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="text-xs text-gray-500 block mb-1">
            Speedo reading, end of journey (km) -- last recorded: {lastKnownReading.toLocaleString("en-KE")}
          </label>
          <input
            type="number"
            step="0.1"
            required
            min={lastKnownReading}
            value={speedoReadingEnd}
            onChange={(e) => setSpeedoReadingEnd(e.target.value)}
            className="w-full border border-gray-200 rounded-md px-3 py-1.5 text-sm"
          />
          {km !== null && <p className="text-xs text-gray-400 mt-1">≈ {km.toLocaleString("en-KE")} km this journey</p>}
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="text-xs text-gray-500 block mb-1">Oil drawn (L)</label>
            <input
              type="number"
              step="0.01"
              value={oilDrawn}
              onChange={(e) => setOilDrawn(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="text-xs text-gray-500 block mb-1">Fuel drawn (L)</label>
            <input
              type="number"
              step="0.01"
              value={fuelDrawn}
              onChange={(e) => setFuelDrawn(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="text-xs text-gray-500 block mb-1">L.P.O. No.</label>
            <input
              type="text"
              value={lpoNo}
              onChange={(e) => setLpoNo(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-1.5 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="text-xs text-gray-500 block mb-1">Cost centre</label>
            <input
              type="text"
              value={costCentre}
              onChange={(e) => setCostCentre(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="text-xs text-gray-500 block mb-1">W/flow No.</label>
            <input
              type="text"
              value={workflowNo}
              onChange={(e) => setWorkflowNo(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="text-xs text-gray-500 block mb-1">Posting No.</label>
            <input
              type="text"
              value={postingNo}
              onChange={(e) => setPostingNo(e.target.value)}
              className="w-full border border-gray-200 rounded-md px-3 py-1.5 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="text-xs text-gray-500 block mb-1">Persons authorizing journey (optional)</label>
          <input
            type="text"
            placeholder="Names of whoever authorized this trip"
            value={authorizedBy}
            onChange={(e) => setAuthorizedBy(e.target.value)}
            className="w-full border border-gray-200 rounded-md px-3 py-1.5 text-sm"
          />
        </div>

        {error && <p className="text-xs text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={submitting || !date || !journeyDetails.trim() || !speedoReadingEnd}
          className="bg-gradient-to-br from-[#3B2E8C] to-[#F2941D] text-white rounded-full py-2 text-sm font-semibold disabled:opacity-50 self-start px-5"
        >
          {submitting ? "Logging..." : "Submit journey"}
        </button>
      </form>
    </div>
  );
}
