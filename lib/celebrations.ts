// Shared birthday/anniversary date math. Only ever compares month+day (never
// the year) for "is this today / how many days away" -- SQLite has no clean
// way to do that in a WHERE clause via Prisma, so we pull the (small)
// employee list and do the comparison in JS instead.

export function daysUntilNextOccurrence(date: Date, today: Date = new Date()): number {
  const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  let next = new Date(todayMidnight.getFullYear(), date.getMonth(), date.getDate());
  if (next < todayMidnight) {
    next = new Date(todayMidnight.getFullYear() + 1, date.getMonth(), date.getDate());
  }
  return Math.round((next.getTime() - todayMidnight.getTime()) / 86400000);
}

export function yearsSince(date: Date, today: Date = new Date()): number {
  let years = today.getFullYear() - date.getFullYear();
  const hasHadAnniversaryThisYear =
    today.getMonth() > date.getMonth() ||
    (today.getMonth() === date.getMonth() && today.getDate() >= date.getDate());
  if (!hasHadAnniversaryThisYear) years -= 1;
  return years;
}

export function formatMonthDay(date: Date): string {
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}
