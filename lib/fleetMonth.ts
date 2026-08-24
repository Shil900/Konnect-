// Shared "which calendar month are we looking at" helpers for the fleet
// dashboard and fuel log filtering -- every month-end figure (fuel spend,
// liters, cost per vehicle) is derived live from FuelLog rows that fall in
// [start, end), rather than a precomputed total, so past months stay
// accurate even if a fuel entry is corrected after the fact.

export type MonthRange = {
  key: string; // "YYYY-MM", also what the ?month= query param uses
  label: string; // "August 2026"
  start: Date;
  end: Date; // exclusive
};

// Parses a "YYYY-MM" string into a MonthRange; falls back to the current
// calendar month for anything missing or malformed.
export function resolveMonth(raw?: string | null): MonthRange {
  const now = new Date();
  let year = now.getFullYear();
  let month = now.getMonth(); // 0-indexed

  if (raw && /^\d{4}-\d{2}$/.test(raw)) {
    const [y, m] = raw.split("-").map(Number);
    if (m >= 1 && m <= 12) {
      year = y;
      month = m - 1;
    }
  }

  const start = new Date(year, month, 1);
  const end = new Date(year, month + 1, 1);
  const key = `${year}-${String(month + 1).padStart(2, "0")}`;
  const label = start.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  return { key, label, start, end };
}

// The last N months (including the given one), most recent first --
// powers the dashboard's month picker.
export function recentMonths(count: number, from: MonthRange = resolveMonth()): MonthRange[] {
  const months: MonthRange[] = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(from.start.getFullYear(), from.start.getMonth() - i, 1);
    months.push(resolveMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`));
  }
  return months;
}

export function formatKES(amount: number) {
  return `KES ${amount.toLocaleString("en-KE", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

export function formatLiters(amount: number) {
  return `${amount.toLocaleString("en-KE", { minimumFractionDigits: 0, maximumFractionDigits: 1 })} L`;
}
