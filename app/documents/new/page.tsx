"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Nav from "@/components/Nav";
import { DocumentIcon } from "@/components/icons";

const CATEGORIES = ["Policy", "Form", "Report", "Safety", "Template", "Other"];

export default function NewDocumentPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [fileUrl, setFileUrl] = useState("");
  const [fileName, setFileName] = useState("");
  const [fileType, setFileType] = useState("");
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("context", "document");
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Couldn't upload that file.");
      }
      const data = await res.json();
      setFileUrl(data.url);
      setFileType(data.type);
      setFileName(data.name ?? file.name);
      if (!title.trim()) setTitle(file.name.replace(/\.[^.]+$/, ""));
    } catch (err: any) {
      setError(err.message ?? "Couldn't upload that file.");
      setFileUrl("");
      setFileType("");
      setFileName("");
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !fileUrl || submitting || uploading) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || undefined,
          category: category || undefined,
          fileUrl,
          fileName,
          fileType,
        }),
      });
      if (res.ok) {
        router.push("/documents");
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Couldn't share that document.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 flex justify-center">
        <div className="w-full max-w-lg bg-white border border-gray-200 rounded-2xl p-6">
          <h1 className="text-lg font-semibold mb-1">Share a document</h1>
          <p className="text-sm text-gray-500 mb-5">
            Policies, forms, reports, templates -- anything worth keeping in one place.
          </p>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div>
              <label className="text-sm text-gray-600 block mb-1">File</label>
              {!fileUrl ? (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="w-full border border-dashed border-gray-300 rounded-md px-3 py-4 text-sm text-gray-500 hover:bg-gray-50 transition-colors disabled:opacity-50"
                >
                  {uploading ? "Uploading..." : "Tap to choose a file from your device"}
                </button>
              ) : (
                <div className="flex items-center gap-2 border border-gray-200 rounded-md px-3 py-2">
                  <DocumentIcon size={18} className="text-gray-400 shrink-0" />
                  <span className="text-xs text-gray-600 truncate flex-1">{fileName}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setFileUrl("");
                      setFileName("");
                      setFileType("");
                      if (fileInputRef.current) fileInputRef.current.value = "";
                    }}
                    className="text-gray-400 hover:text-gray-700 text-sm shrink-0"
                  >
                    ×
                  </button>
                </div>
              )}
              <input
                ref={fileInputRef}
                type="file"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            <div>
              <label className="text-sm text-gray-600 block mb-1">Title</label>
              <input
                type="text"
                required
                placeholder="e.g. Leave Application Form"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="text-sm text-gray-600 block mb-1">Category (optional)</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm bg-white"
              >
                <option value="">Select a category</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-sm text-gray-600 block mb-1">Description (optional)</label>
              <textarea
                rows={3}
                placeholder="What's this document for?"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm resize-y"
              />
            </div>

            {error && <p className="text-xs text-red-600">{error}</p>}

            <button
              type="submit"
              disabled={submitting || uploading || !title.trim() || !fileUrl}
              className="bg-gradient-to-br from-[#3B2E8C] to-[#F2941D] text-white rounded-full py-2.5 text-sm font-semibold disabled:opacity-50 self-start px-6"
            >
              {submitting ? "Sharing..." : "Share document"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
