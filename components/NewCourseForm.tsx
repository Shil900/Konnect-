"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  COURSE_CATEGORIES,
  SKILL_LEVELS,
  MATERIAL_TYPES,
  RESOURCE_TYPES,
  ENROLLMENT_SCOPES,
  ASSESSMENT_TYPES,
  type CourseModule,
  type CourseMaterial,
  type CourseAssessment,
  type CourseResource,
} from "@/lib/courseHelpers";

type InstructorOption = { id: string; name: string; team: string | null; email: string; avatarUrl: string | null };
type GroupOption = { id: string; name: string; kind: string };
type CourseOption = { id: string; title: string };

async function uploadCourseFile(file: File): Promise<{ url: string; type: string; name: string } | null> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("context", "course");
  const res = await fetch("/api/upload", { method: "POST", body: formData });
  if (!res.ok) return null;
  return res.json();
}

// Collapsible wrapper for each of the form's numbered sections -- plain
// text in <summary> (no inputs), so the native <details> toggle behavior
// never fights with a focusable child the way it would for module titles.
function Section({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <details open className="border border-gray-200 rounded-xl mb-3">
      <summary className="cursor-pointer select-none px-4 py-3 font-semibold text-sm flex items-center justify-between [&::-webkit-details-marker]:hidden">
        <span>{title}</span>
        <span className="text-gray-400 text-xs">▾</span>
      </summary>
      <div className="px-4 pb-4 flex flex-col gap-3 border-t border-gray-100 pt-3">
        {subtitle && <p className="text-xs text-gray-400 -mt-1">{subtitle}</p>}
        {children}
      </div>
    </details>
  );
}

// One row of a materials/resources list -- a type select, a name field,
// a URL field you can either paste into directly (for youtube/teams/
// sharepoint/external-site links) or fill via the Upload button, which
// posts the picked file to /api/upload and fills the URL/type in for you.
function AttachmentRow<T extends { type: string; name: string; url: string }>({
  item,
  typeOptions,
  onChange,
  onRemove,
}: {
  item: T;
  typeOptions: { value: string; label: string }[];
  onChange: (patch: Partial<T>) => void;
  onRemove: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  async function handleFile(file: File) {
    setUploading(true);
    try {
      const result = await uploadCourseFile(file);
      if (result) {
        onChange({ url: result.url, type: result.type, name: item.name || result.name } as Partial<T>);
      }
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="border border-gray-200 rounded-lg p-2.5 flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <select
          value={item.type}
          onChange={(e) => onChange({ type: e.target.value } as Partial<T>)}
          className="border border-gray-200 rounded-md px-2 py-1 text-xs bg-white shrink-0"
        >
          {typeOptions.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <input
          type="text"
          placeholder="Name"
          value={item.name}
          onChange={(e) => onChange({ name: e.target.value } as Partial<T>)}
          className="flex-1 min-w-0 border border-gray-200 rounded-md px-2 py-1 text-xs"
        />
        <button type="button" onClick={onRemove} className="text-gray-400 hover:text-red-600 text-sm shrink-0">
          ×
        </button>
      </div>
      <div className="flex items-center gap-2">
        <input
          type="text"
          placeholder="URL (paste a link, or upload a file)"
          value={item.url}
          onChange={(e) => onChange({ url: e.target.value } as Partial<T>)}
          className="flex-1 min-w-0 border border-gray-200 rounded-md px-2 py-1 text-xs"
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          className="text-xs text-accent font-medium shrink-0 disabled:opacity-50"
        >
          {uploading ? "Uploading..." : "Upload"}
        </button>
        <input
          ref={fileRef}
          type="file"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
            e.target.value = "";
          }}
        />
      </div>
    </div>
  );
}

function ImageUploadField({
  label,
  url,
  onUploaded,
}: {
  label: string;
  url: string;
  onUploaded: (url: string) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  async function handleFile(file: File) {
    setUploading(true);
    try {
      const result = await uploadCourseFile(file);
      if (result) onUploaded(result.url);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div>
      <label className="text-sm text-gray-600 block mb-1">{label}</label>
      <div className="flex items-center gap-3">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="" className="w-16 h-16 rounded-lg object-cover border border-gray-200" />
        ) : (
          <div className="w-16 h-16 rounded-lg bg-gray-50 border border-dashed border-gray-200" />
        )}
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          className="text-xs text-accent font-medium disabled:opacity-50"
        >
          {uploading ? "Uploading..." : url ? "Replace" : "Upload"}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
            e.target.value = "";
          }}
        />
      </div>
    </div>
  );
}

export default function NewCourseForm({
  instructors,
  groups,
  courses,
}: {
  instructors: InstructorOption[];
  groups: GroupOption[];
  courses: CourseOption[];
}) {
  const router = useRouter();

  // 1. Basic information
  const [title, setTitle] = useState("");
  const [shortDescription, setShortDescription] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [department, setDepartment] = useState("");
  const [skillLevel, setSkillLevel] = useState("");
  const [language, setLanguage] = useState("English");

  // 2. Thumbnail
  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [bannerUrl, setBannerUrl] = useState("");

  // 3. Instructor
  const [instructorId, setInstructorId] = useState("");
  const [instructorBio, setInstructorBio] = useState("");
  const [instructorDept, setInstructorDept] = useState("");
  const [instructorEmail, setInstructorEmail] = useState("");
  const [instructorPhotoUrl, setInstructorPhotoUrl] = useState("");

  // 4/5. Course content + learning materials
  const [modules, setModules] = useState<CourseModule[]>([]);
  const [collapsedModules, setCollapsedModules] = useState<Set<string>>(new Set());
  const [learningMaterials, setLearningMaterials] = useState<CourseMaterial[]>([]);

  // 6. Duration
  const [durationHours, setDurationHours] = useState("");
  const [durationMins, setDurationMins] = useState("");
  const [lessonsCount, setLessonsCount] = useState("");

  // 7. Enrollment
  const [enrollmentScope, setEnrollmentScope] = useState("everyone");
  const [enrollmentGroupIds, setEnrollmentGroupIds] = useState<string[]>([]);

  // 8. Prerequisites
  const [prerequisiteCourseIds, setPrerequisiteCourseIds] = useState<string[]>([]);

  // 9. Schedule
  const [availableFrom, setAvailableFrom] = useState("");
  const [enrollmentDeadline, setEnrollmentDeadline] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [liveSessionDate, setLiveSessionDate] = useState("");
  const [liveSessionTime, setLiveSessionTime] = useState("");

  // 10. Assessments
  const [assessments, setAssessments] = useState<CourseAssessment[]>([]);

  // 11. Certificate
  const [issueCertificate, setIssueCertificate] = useState(false);
  const [certificateName, setCertificateName] = useState("");
  const [certificateTemplate, setCertificateTemplate] = useState("Classic");
  const [certificateDigitalSignature, setCertificateDigitalSignature] = useState(false);
  const [certificateQrVerification, setCertificateQrVerification] = useState(true);
  const [certificateNumberPrefix, setCertificateNumberPrefix] = useState("");

  // 12. Notifications
  const [notifyEmployees, setNotifyEmployees] = useState(true);
  const [notifyManagers, setNotifyManagers] = useState(false);
  const [notifyDeptHeads, setNotifyDeptHeads] = useState(false);
  const [remindBeforeDeadline, setRemindBeforeDeadline] = useState(false);
  const [remindBeforeLive, setRemindBeforeLive] = useState(false);
  const [remindAfterCompletion, setRemindAfterCompletion] = useState(false);

  // 13. Discussion
  const [discussionBoard, setDiscussionBoard] = useState(true);
  const [askInstructor, setAskInstructor] = useState(true);
  const [commentsEnabled, setCommentsEnabled] = useState(true);
  const [questionsEnabled, setQuestionsEnabled] = useState(true);

  // 15. Resources
  const [resourcesAttached, setResourcesAttached] = useState<CourseResource[]>([]);

  // 16. Settings
  const [status, setStatus] = useState<"draft" | "published" | "archived">("draft");
  const [featured, setFeatured] = useState(false);
  const [allowDownloads, setAllowDownloads] = useState(true);
  const [mobileFriendly, setMobileFriendly] = useState(true);
  const [printableNotes, setPrintableNotes] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function selectInstructor(id: string) {
    setInstructorId(id);
    const found = instructors.find((i) => i.id === id);
    if (found) {
      setInstructorDept(found.team ?? "");
      setInstructorEmail(found.email);
      setInstructorPhotoUrl(found.avatarUrl ?? "");
    }
  }

  // Modules
  function addModule() {
    setModules((m) => [...m, { id: crypto.randomUUID(), title: `Module ${m.length + 1}`, materials: [] }]);
  }
  function updateModule(id: string, patch: Partial<CourseModule>) {
    setModules((m) => m.map((mod) => (mod.id === id ? { ...mod, ...patch } : mod)));
  }
  function removeModule(id: string) {
    setModules((m) => m.filter((mod) => mod.id !== id));
  }
  function moveModule(id: string, dir: -1 | 1) {
    setModules((m) => {
      const idx = m.findIndex((mod) => mod.id === id);
      const next = idx + dir;
      if (next < 0 || next >= m.length) return m;
      const copy = [...m];
      [copy[idx], copy[next]] = [copy[next], copy[idx]];
      return copy;
    });
  }
  function toggleCollapse(id: string) {
    setCollapsedModules((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  }
  function addModuleMaterial(moduleId: string) {
    setModules((m) =>
      m.map((mod) =>
        mod.id === moduleId ? { ...mod, materials: [...mod.materials, { type: "pdf", name: "", url: "" }] } : mod
      )
    );
  }
  function updateModuleMaterial(moduleId: string, idx: number, patch: Partial<CourseMaterial>) {
    setModules((m) =>
      m.map((mod) =>
        mod.id === moduleId
          ? { ...mod, materials: mod.materials.map((mat, i) => (i === idx ? { ...mat, ...patch } : mat)) }
          : mod
      )
    );
  }
  function removeModuleMaterial(moduleId: string, idx: number) {
    setModules((m) =>
      m.map((mod) => (mod.id === moduleId ? { ...mod, materials: mod.materials.filter((_, i) => i !== idx) } : mod))
    );
  }

  // Learning materials (flat)
  function addLearningMaterial() {
    setLearningMaterials((a) => [...a, { type: "pdf", name: "", url: "" }]);
  }
  function updateLearningMaterial(idx: number, patch: Partial<CourseMaterial>) {
    setLearningMaterials((a) => a.map((m, i) => (i === idx ? { ...m, ...patch } : m)));
  }
  function removeLearningMaterial(idx: number) {
    setLearningMaterials((a) => a.filter((_, i) => i !== idx));
  }

  // Resources (flat)
  function addResource() {
    setResourcesAttached((a) => [...a, { type: "sop", name: "", url: "" }]);
  }
  function updateResource(idx: number, patch: Partial<CourseResource>) {
    setResourcesAttached((a) => a.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  }
  function removeResource(idx: number) {
    setResourcesAttached((a) => a.filter((_, i) => i !== idx));
  }

  // Assessments
  function addAssessment() {
    setAssessments((a) => [
      ...a,
      {
        id: crypto.randomUUID(),
        type: "quiz",
        title: "",
        passingMark: 70,
        attempts: 1,
        timeLimitMinutes: null,
        randomize: false,
        autoGrade: true,
        questions: [],
      },
    ]);
  }
  function updateAssessment(id: string, patch: Partial<CourseAssessment>) {
    setAssessments((a) => a.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  }
  function removeAssessment(id: string) {
    setAssessments((a) => a.filter((x) => x.id !== id));
  }
  function addQuestion(assessmentId: string) {
    setAssessments((a) =>
      a.map((x) =>
        x.id === assessmentId
          ? { ...x, questions: [...x.questions, { text: "", options: ["", "", "", ""], correctIndex: 0 }] }
          : x
      )
    );
  }
  function removeQuestion(assessmentId: string, qi: number) {
    setAssessments((a) =>
      a.map((x) => (x.id === assessmentId ? { ...x, questions: x.questions.filter((_, i) => i !== qi) } : x))
    );
  }
  function updateQuestionText(assessmentId: string, qi: number, text: string) {
    setAssessments((a) =>
      a.map((x) =>
        x.id === assessmentId
          ? { ...x, questions: x.questions.map((q, i) => (i === qi ? { ...q, text } : q)) }
          : x
      )
    );
  }
  function updateQuestionOption(assessmentId: string, qi: number, oi: number, value: string) {
    setAssessments((a) =>
      a.map((x) =>
        x.id === assessmentId
          ? {
              ...x,
              questions: x.questions.map((q, i) =>
                i === qi ? { ...q, options: q.options.map((o, j) => (j === oi ? value : o)) } : q
              ),
            }
          : x
      )
    );
  }
  function setQuestionCorrect(assessmentId: string, qi: number, correctIndex: number) {
    setAssessments((a) =>
      a.map((x) =>
        x.id === assessmentId
          ? { ...x, questions: x.questions.map((q, i) => (i === qi ? { ...q, correctIndex } : q)) }
          : x
      )
    );
  }

  function toggleGroupId(id: string) {
    setEnrollmentGroupIds((ids) => (ids.includes(id) ? ids.filter((g) => g !== id) : [...ids, id]));
  }
  function togglePrereq(id: string) {
    setPrerequisiteCourseIds((ids) => (ids.includes(id) ? ids.filter((c) => c !== id) : [...ids, id]));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !description.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const liveSessionAt =
        liveSessionDate && liveSessionTime ? new Date(`${liveSessionDate}T${liveSessionTime}`).toISOString() : undefined;

      const res = await fetch("/api/courses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          shortDescription: shortDescription.trim(),
          description: description.trim(),
          category: category || undefined,
          department: department || undefined,
          skillLevel: skillLevel || undefined,
          language: language || undefined,

          thumbnailUrl: thumbnailUrl || undefined,
          bannerUrl: bannerUrl || undefined,

          instructorId: instructorId || undefined,
          instructorBio: instructorBio || undefined,
          instructorDept: instructorDept || undefined,
          instructorEmail: instructorEmail || undefined,
          instructorPhotoUrl: instructorPhotoUrl || undefined,

          modules,
          learningMaterials,

          durationHours: durationHours || undefined,
          durationMins: durationMins || undefined,
          lessonsCount: lessonsCount || undefined,

          enrollmentScope,
          enrollmentGroupIds,

          prerequisiteCourseIds,

          availableFrom: availableFrom || undefined,
          enrollmentDeadline: enrollmentDeadline || undefined,
          expiryDate: expiryDate || undefined,
          liveSessionAt,

          assessments,

          issueCertificate,
          certificateName: certificateName || undefined,
          certificateTemplate: certificateTemplate || undefined,
          certificateDigitalSignature,
          certificateQrVerification,
          certificateNumberPrefix: certificateNumberPrefix || undefined,

          notifyEmployees,
          notifyManagers,
          notifyDeptHeads,
          remindBeforeDeadline,
          remindBeforeLive,
          remindAfterCompletion,

          discussionBoard,
          askInstructor,
          commentsEnabled,
          questionsEnabled,

          resourcesAttached,

          status,
          featured,
          allowDownloads,
          mobileFriendly,
          printableNotes,
        }),
      });
      if (res.ok) {
        router.push("/training");
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Couldn't publish that course.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass = "w-full border border-gray-200 rounded-md px-3 py-2 text-sm";
  const labelClass = "text-sm text-gray-600 block mb-1";

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-2xl">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-lg font-semibold">Create a training course</h1>
      </div>

      <Section title="1. Basic Information">
        <div>
          <label className={labelClass}>Course Title</label>
          <input required value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Short Description</label>
          <input
            value={shortDescription}
            onChange={(e) => setShortDescription(e.target.value)}
            placeholder="One line shown on the course card"
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Detailed Overview</label>
          <textarea
            required
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={`${inputClass} resize-y`}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Course Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className={`${inputClass} bg-white`}>
              <option value="">Select</option>
              {COURSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>Skill Level</label>
            <select value={skillLevel} onChange={(e) => setSkillLevel(e.target.value)} className={`${inputClass} bg-white`}>
              <option value="">Select</option>
              {SKILL_LEVELS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>Department</label>
            <input value={department} onChange={(e) => setDepartment(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Language</label>
            <input value={language} onChange={(e) => setLanguage(e.target.value)} className={inputClass} />
          </div>
        </div>
      </Section>

      <Section title="2. Course Thumbnail">
        <ImageUploadField label="Upload Cover Image" url={thumbnailUrl} onUploaded={setThumbnailUrl} />
        <ImageUploadField label="Upload Banner" url={bannerUrl} onUploaded={setBannerUrl} />
      </Section>

      <Section title="3. Instructor Information">
        <div>
          <label className={labelClass}>Select Instructor</label>
          <select value={instructorId} onChange={(e) => selectInstructor(e.target.value)} className={`${inputClass} bg-white`}>
            <option value="">None</option>
            {instructors.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
                {i.team ? ` · ${i.team}` : ""}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass}>Instructor Bio</label>
          <textarea rows={2} value={instructorBio} onChange={(e) => setInstructorBio(e.target.value)} className={`${inputClass} resize-y`} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Department</label>
            <input value={instructorDept} onChange={(e) => setInstructorDept(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Contact Email</label>
            <input type="email" value={instructorEmail} onChange={(e) => setInstructorEmail(e.target.value)} className={inputClass} />
          </div>
        </div>
        <ImageUploadField label="Profile Photo" url={instructorPhotoUrl} onUploaded={setInstructorPhotoUrl} />
      </Section>

      <Section title="4. Course Content" subtitle="Add modules/sections, each with its own materials.">
        {modules.map((mod, mi) => (
          <div key={mod.id} className="border border-gray-200 rounded-lg">
            <div className="flex items-center gap-2 px-3 py-2">
              <button type="button" onClick={() => toggleCollapse(mod.id)} className="text-gray-400 text-xs shrink-0 w-4">
                {collapsedModules.has(mod.id) ? "▸" : "▾"}
              </button>
              <input
                value={mod.title}
                onChange={(e) => updateModule(mod.id, { title: e.target.value })}
                className="flex-1 min-w-0 border-none focus:ring-0 outline-none text-sm font-medium bg-transparent"
              />
              <button type="button" onClick={() => moveModule(mod.id, -1)} disabled={mi === 0} className="text-gray-400 disabled:opacity-30 text-xs px-1">
                ↑
              </button>
              <button
                type="button"
                onClick={() => moveModule(mod.id, 1)}
                disabled={mi === modules.length - 1}
                className="text-gray-400 disabled:opacity-30 text-xs px-1"
              >
                ↓
              </button>
              <button type="button" onClick={() => removeModule(mod.id)} className="text-red-500 text-xs shrink-0">
                Delete
              </button>
            </div>
            {!collapsedModules.has(mod.id) && (
              <div className="px-3 pb-3 flex flex-col gap-2 border-t border-gray-100 pt-2">
                {mod.materials.map((mat, mati) => (
                  <AttachmentRow
                    key={mati}
                    item={mat}
                    typeOptions={MATERIAL_TYPES}
                    onChange={(patch) => updateModuleMaterial(mod.id, mati, patch)}
                    onRemove={() => removeModuleMaterial(mod.id, mati)}
                  />
                ))}
                <button type="button" onClick={() => addModuleMaterial(mod.id)} className="text-xs text-accent font-medium self-start">
                  + Add material
                </button>
              </div>
            )}
          </div>
        ))}
        <button type="button" onClick={addModule} className="text-xs text-accent font-semibold self-start">
          + Add module
        </button>
      </Section>

      <Section title="5. Learning Materials" subtitle="Attached at the course level, not tied to a specific module.">
        {learningMaterials.map((m, i) => (
          <AttachmentRow
            key={i}
            item={m}
            typeOptions={MATERIAL_TYPES}
            onChange={(patch) => updateLearningMaterial(i, patch)}
            onRemove={() => removeLearningMaterial(i)}
          />
        ))}
        <button type="button" onClick={addLearningMaterial} className="text-xs text-accent font-medium self-start">
          + Add material
        </button>
      </Section>

      <Section title="6. Duration" subtitle="e.g. 8 Lessons · 12 Hours">
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className={labelClass}>Lessons</label>
            <input type="number" min={0} value={lessonsCount} onChange={(e) => setLessonsCount(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Hours</label>
            <input type="number" min={0} value={durationHours} onChange={(e) => setDurationHours(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Minutes</label>
            <input type="number" min={0} max={59} value={durationMins} onChange={(e) => setDurationMins(e.target.value)} className={inputClass} />
          </div>
        </div>
      </Section>

      <Section title="7. Enrollment" subtitle="Choose who can access this course.">
        <div>
          <label className={labelClass}>Access</label>
          <select value={enrollmentScope} onChange={(e) => setEnrollmentScope(e.target.value)} className={`${inputClass} bg-white`}>
            {ENROLLMENT_SCOPES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
        {(enrollmentScope === "departments" || enrollmentScope === "stations" || enrollmentScope === "teams") && (
          <div>
            <p className="text-xs text-gray-500 mb-1.5">Select which groups can access this course</p>
            <div className="flex flex-col gap-1 max-h-40 overflow-y-auto border border-gray-100 rounded-lg p-2">
              {groups.map((g) => (
                <label key={g.id} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={enrollmentGroupIds.includes(g.id)} onChange={() => toggleGroupId(g.id)} className="rounded" />
                  {g.name}
                </label>
              ))}
              {groups.length === 0 && <p className="text-xs text-gray-400">No groups yet.</p>}
            </div>
          </div>
        )}
      </Section>

      <Section title="8. Prerequisites" subtitle="Employee must complete these first.">
        <div className="flex flex-col gap-1 max-h-40 overflow-y-auto border border-gray-100 rounded-lg p-2">
          {courses.map((c) => (
            <label key={c.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={prerequisiteCourseIds.includes(c.id)}
                onChange={() => togglePrereq(c.id)}
                className="rounded"
              />
              {c.title}
            </label>
          ))}
          {courses.length === 0 && <p className="text-xs text-gray-400">No other courses published yet.</p>}
        </div>
      </Section>

      <Section title="9. Schedule">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Available From</label>
            <input type="date" value={availableFrom} onChange={(e) => setAvailableFrom(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Enrollment Deadline</label>
            <input type="date" value={enrollmentDeadline} onChange={(e) => setEnrollmentDeadline(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Course Expiry</label>
            <input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} className={inputClass} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelClass}>Live Session Date</label>
              <input type="date" value={liveSessionDate} onChange={(e) => setLiveSessionDate(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Live Session Time</label>
              <input type="time" value={liveSessionTime} onChange={(e) => setLiveSessionTime(e.target.value)} className={inputClass} />
            </div>
          </div>
        </div>
      </Section>

      <Section title="10. Assessments">
        {assessments.map((a) => (
          <div key={a.id} className="border border-gray-200 rounded-lg p-3 flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <select
                value={a.type}
                onChange={(e) => updateAssessment(a.id, { type: e.target.value })}
                className="border border-gray-200 rounded-md px-2 py-1 text-xs bg-white shrink-0"
              >
                {ASSESSMENT_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
              <input
                placeholder="Title"
                value={a.title}
                onChange={(e) => updateAssessment(a.id, { title: e.target.value })}
                className="flex-1 min-w-0 border border-gray-200 rounded-md px-2 py-1 text-xs"
              />
              <button type="button" onClick={() => removeAssessment(a.id)} className="text-gray-400 hover:text-red-600 text-sm shrink-0">
                ×
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-xs text-gray-500 block mb-0.5">Passing Mark %</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={a.passingMark ?? ""}
                  onChange={(e) => updateAssessment(a.id, { passingMark: e.target.value ? Number(e.target.value) : null })}
                  className="w-full border border-gray-200 rounded-md px-2 py-1 text-xs"
                />
              </div>
              <div>
                <label className="text-xs text-gray-500 block mb-0.5">Attempts</label>
                <input
                  type="number"
                  min={1}
                  value={a.attempts ?? ""}
                  onChange={(e) => updateAssessment(a.id, { attempts: e.target.value ? Number(e.target.value) : null })}
                  className="w-full border border-gray-200 rounded-md px-2 py-1 text-xs"
                />
              </div>
              <div>
                <label className="text-xs text-gray-500 block mb-0.5">Time Limit (min)</label>
                <input
                  type="number"
                  min={0}
                  value={a.timeLimitMinutes ?? ""}
                  onChange={(e) => updateAssessment(a.id, { timeLimitMinutes: e.target.value ? Number(e.target.value) : null })}
                  className="w-full border border-gray-200 rounded-md px-2 py-1 text-xs"
                />
              </div>
            </div>
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-1.5 text-xs text-gray-600">
                <input type="checkbox" checked={a.randomize} onChange={(e) => updateAssessment(a.id, { randomize: e.target.checked })} className="rounded" />
                Random Questions
              </label>
              <label className="flex items-center gap-1.5 text-xs text-gray-600">
                <input type="checkbox" checked={a.autoGrade} onChange={(e) => updateAssessment(a.id, { autoGrade: e.target.checked })} className="rounded" />
                Auto Grade
              </label>
            </div>

            {(a.type === "quiz" || a.type === "final_exam") && (
              <div className="flex flex-col gap-2 border-t border-gray-100 pt-2">
                {a.questions.map((q, qi) => (
                  <div key={qi} className="border border-gray-100 rounded-md p-2 flex flex-col gap-1.5">
                    <div className="flex items-center gap-2">
                      <input
                        placeholder={`Question ${qi + 1}`}
                        value={q.text}
                        onChange={(e) => updateQuestionText(a.id, qi, e.target.value)}
                        className="flex-1 min-w-0 border border-gray-200 rounded-md px-2 py-1 text-xs"
                      />
                      <button type="button" onClick={() => removeQuestion(a.id, qi)} className="text-gray-400 hover:text-red-600 text-sm shrink-0">
                        ×
                      </button>
                    </div>
                    {q.options.map((opt, oi) => (
                      <label key={oi} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name={`correct-${a.id}-${qi}`}
                          checked={q.correctIndex === oi}
                          onChange={() => setQuestionCorrect(a.id, qi, oi)}
                        />
                        <input
                          placeholder={`Option ${oi + 1}`}
                          value={opt}
                          onChange={(e) => updateQuestionOption(a.id, qi, oi, e.target.value)}
                          className="flex-1 min-w-0 border border-gray-200 rounded-md px-2 py-1 text-xs"
                        />
                      </label>
                    ))}
                  </div>
                ))}
                <button type="button" onClick={() => addQuestion(a.id)} className="text-xs text-accent font-medium self-start">
                  + Add question
                </button>
              </div>
            )}
          </div>
        ))}
        <button type="button" onClick={addAssessment} className="text-xs text-accent font-semibold self-start">
          + Add assessment
        </button>
      </Section>

      <Section title="11. Certificate">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={issueCertificate} onChange={(e) => setIssueCertificate(e.target.checked)} className="rounded" />
          Issue Certificate
        </label>
        {issueCertificate && (
          <>
            <div>
              <label className={labelClass}>Certificate Name</label>
              <input value={certificateName} onChange={(e) => setCertificateName(e.target.value)} className={inputClass} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>Certificate Template</label>
                <select value={certificateTemplate} onChange={(e) => setCertificateTemplate(e.target.value)} className={`${inputClass} bg-white`}>
                  {["Classic", "Modern", "Compact"].map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Certificate Number Prefix</label>
                <input value={certificateNumberPrefix} onChange={(e) => setCertificateNumberPrefix(e.target.value)} placeholder="e.g. KGC" className={inputClass} />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={certificateDigitalSignature}
                onChange={(e) => setCertificateDigitalSignature(e.target.checked)}
                className="rounded"
              />
              Digital Signature
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={certificateQrVerification}
                onChange={(e) => setCertificateQrVerification(e.target.checked)}
                className="rounded"
              />
              QR Code Verification
            </label>
            <p className="text-xs text-gray-400">
              Certificate numbers are generated automatically the moment someone completes the course.
            </p>
          </>
        )}
      </Section>

      <Section title="12. Notifications">
        <p className="text-xs text-gray-500 -mt-1">Automatically notify</p>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={notifyEmployees} onChange={(e) => setNotifyEmployees(e.target.checked)} className="rounded" />
          Employees
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={notifyManagers} onChange={(e) => setNotifyManagers(e.target.checked)} className="rounded" />
          Managers
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={notifyDeptHeads} onChange={(e) => setNotifyDeptHeads(e.target.checked)} className="rounded" />
          Department Heads
        </label>
        <p className="text-xs text-gray-500 mt-1">Send reminders</p>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={remindBeforeDeadline} onChange={(e) => setRemindBeforeDeadline(e.target.checked)} className="rounded" />
          Before deadline
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={remindBeforeLive} onChange={(e) => setRemindBeforeLive(e.target.checked)} className="rounded" />
          Before live class
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={remindAfterCompletion} onChange={(e) => setRemindAfterCompletion(e.target.checked)} className="rounded" />
          After completion
        </label>
      </Section>

      <Section title="13. Discussion">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={discussionBoard} onChange={(e) => setDiscussionBoard(e.target.checked)} className="rounded" />
          Discussion Board
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={askInstructor} onChange={(e) => setAskInstructor(e.target.checked)} className="rounded" />
          Ask Instructor
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={commentsEnabled} onChange={(e) => setCommentsEnabled(e.target.checked)} className="rounded" />
          Comments
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={questionsEnabled} onChange={(e) => setQuestionsEnabled(e.target.checked)} className="rounded" />
          Questions
        </label>
      </Section>

      <Section title="15. Resources" subtitle="SOPs, policies, technical manuals, safety procedures, drawings.">
        {resourcesAttached.map((r, i) => (
          <AttachmentRow key={i} item={r} typeOptions={RESOURCE_TYPES.map((t) => ({ value: t.value, label: t.label }))} onChange={(patch) => updateResource(i, patch)} onRemove={() => removeResource(i)} />
        ))}
        <button type="button" onClick={addResource} className="text-xs text-accent font-medium self-start">
          + Add resource
        </button>
      </Section>

      <Section title="16. Settings">
        <div>
          <label className={labelClass}>Status</label>
          <div className="flex gap-1 bg-gray-50 rounded-full p-1 w-fit">
            {(["draft", "published", "archived"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatus(s)}
                className={`text-xs font-semibold px-3 py-1.5 rounded-full transition-colors capitalize ${
                  status === s ? "bg-white shadow-sm text-[#3B2E8C]" : "text-gray-500"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} className="rounded" />
          Featured Course
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={allowDownloads} onChange={(e) => setAllowDownloads(e.target.checked)} className="rounded" />
          Allow Downloads
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={mobileFriendly} onChange={(e) => setMobileFriendly(e.target.checked)} className="rounded" />
          Mobile Friendly
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={printableNotes} onChange={(e) => setPrintableNotes(e.target.checked)} className="rounded" />
          Printable Notes
        </label>
      </Section>

      {error && <p className="text-xs text-red-600 mb-3">{error}</p>}

      <button
        type="submit"
        disabled={submitting || !title.trim() || !description.trim()}
        className="bg-gradient-to-br from-[#3B2E8C] to-[#F2941D] text-white rounded-full py-2.5 text-sm font-semibold disabled:opacity-50 px-6"
      >
        {submitting ? "Saving..." : status === "published" ? "Publish course" : "Save course"}
      </button>
    </form>
  );
}
