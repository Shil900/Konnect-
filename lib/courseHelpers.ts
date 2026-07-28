// Shared constants + types for the Training/e-learning course builder.
// The nested, variable-shape parts of a course (modules, materials,
// assessments, resources) are stored as Prisma Json columns rather than
// their own relational tables -- Prisma/SQLite hand back the already
// -parsed JS value, so these helpers mostly just guard against null/old
// rows rather than doing real JSON.parse work.

export const COURSE_CATEGORIES = [
  "Technical",
  "Safety",
  "Leadership",
  "ICT",
  "Compliance",
  "Finance",
  "Engineering",
  "Environmental",
  "Customer Service",
  "Procurement",
];

export const SKILL_LEVELS = ["Beginner", "Intermediate", "Advanced"];

export const MATERIAL_TYPES: { value: string; label: string; isLink: boolean }[] = [
  { value: "pdf", label: "PDF", isLink: false },
  { value: "doc", label: "Word", isLink: false },
  { value: "ppt", label: "PowerPoint", isLink: false },
  { value: "xlsx", label: "Excel", isLink: false },
  { value: "image", label: "Image", isLink: false },
  { value: "video", label: "Video", isLink: false },
  { value: "audio", label: "Audio", isLink: false },
  { value: "zip", label: "ZIP", isLink: false },
  { value: "youtube", label: "YouTube link", isLink: true },
  { value: "teams", label: "Microsoft Teams recording", isLink: true },
  { value: "sharepoint", label: "SharePoint link", isLink: true },
  { value: "link", label: "External website", isLink: true },
];

export const RESOURCE_TYPES = [
  { value: "sop", label: "SOPs" },
  { value: "policy", label: "Policies" },
  { value: "manual", label: "Technical Manuals" },
  { value: "safety_procedure", label: "Safety Procedures" },
  { value: "engineering_drawing", label: "Engineering Drawings" },
];

export const ENROLLMENT_SCOPES: { value: string; label: string }[] = [
  { value: "everyone", label: "Everyone" },
  { value: "departments", label: "Specific Departments" },
  { value: "stations", label: "Stations" },
  { value: "teams", label: "Teams" },
  { value: "managers", label: "Managers Only" },
  { value: "trainees", label: "Graduate Trainees" },
];

export const ASSESSMENT_TYPES: { value: string; label: string }[] = [
  { value: "quiz", label: "Quiz" },
  { value: "assignment", label: "Assignment" },
  { value: "practical", label: "Practical Assessment" },
  { value: "final_exam", label: "Final Exam" },
];

export type CourseMaterial = { type: string; name: string; url: string };
export type CourseModule = { id: string; title: string; materials: CourseMaterial[] };
export type CourseQuestion = { text: string; options: string[]; correctIndex: number };
export type CourseAssessment = {
  id: string;
  type: string;
  title: string;
  passingMark: number | null;
  attempts: number | null;
  timeLimitMinutes: number | null;
  randomize: boolean;
  autoGrade: boolean;
  questions: CourseQuestion[];
};
export type CourseResource = { type: string; name: string; url: string };

// Course's nested-shape fields (modules, materials, assessments,
// resources, id lists) are stored as JSON-encoded String columns -- this
// project's Prisma/SQLite connector doesn't support the Json type -- so
// this doubles as both "give me a safe array" and "parse it from the
// stored JSON string" depending on what a caller happens to pass in.
export function asArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (typeof value === "string" && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

// Inverse of asArray -- used when writing modules/materials/assessments/
// resources/id-list fields back to the database.
export function toJsonString(value: unknown): string {
  return JSON.stringify(Array.isArray(value) ? value : []);
}

export function materialLabel(type: string): string {
  return MATERIAL_TYPES.find((m) => m.value === type)?.label ?? type;
}

export function resourceLabel(type: string): string {
  return RESOURCE_TYPES.find((r) => r.value === type)?.label ?? type;
}

export function enrollmentLabel(scope: string | null | undefined): string {
  return ENROLLMENT_SCOPES.find((s) => s.value === scope)?.label ?? "Everyone";
}

export function assessmentLabel(type: string): string {
  return ASSESSMENT_TYPES.find((a) => a.value === type)?.label ?? type;
}
