"use client";

import { useState } from "react";
import Link from "next/link";

export default function CourseCompleteButton({
  courseId,
  initialCompleted,
  initialCertificateNumber = null,
}: {
  courseId: string;
  initialCompleted: boolean;
  initialCertificateNumber?: string | null;
}) {
  const [completed, setCompleted] = useState(initialCompleted);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [certificateNumber, setCertificateNumber] = useState<string | null>(initialCertificateNumber);

  async function toggle() {
    if (pending) return;
    setPending(true);
    setError(null);
    const was = completed;
    setCompleted(!was);
    try {
      const res = await fetch(`/api/courses/${courseId}/complete`, { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        setCompleted(data.completed);
        if (data.certificate?.certificateNumber) setCertificateNumber(data.certificate.certificateNumber);
      } else {
        // Revert the optimistic toggle -- most commonly this fails
        // because a prerequisite course hasn't been completed yet.
        setCompleted(was);
        const body = await res.json().catch(() => ({}));
        setError(body.error ?? "Couldn't update that.");
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        onClick={toggle}
        disabled={pending}
        className={`text-xs font-semibold rounded-full px-3 py-1.5 transition-colors disabled:opacity-50 ${
          completed ? "bg-emerald-50 text-emerald-700" : "bg-gray-50 text-gray-600 hover:bg-gray-100"
        }`}
      >
        {completed ? "✓ Completed" : "Mark as complete"}
      </button>
      {error && <p className="text-xs text-red-600 text-right max-w-[220px]">{error}</p>}
      {certificateNumber && (
        <Link href={`/certify/${certificateNumber}`} className="text-xs text-accent hover:underline">
          View certificate →
        </Link>
      )}
    </div>
  );
}
