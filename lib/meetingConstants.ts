// Pure, dependency-free constants shared by both server code
// (lib/meetingHelpers.ts) and client components (NewMeetingForm.tsx) --
// kept in their own file so client components never have to import
// meetingHelpers.ts itself, which pulls in Prisma/nodemailer and would
// break if bundled into client code.
export const RECURRENCE_OPTIONS = [
  { value: "", label: "Does not repeat" },
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
];
