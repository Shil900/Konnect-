"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Nav from "@/components/Nav";
import { MediaIcon } from "@/components/icons";

export default function NewStoryPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [imageUrl, setImageUrl] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [caption, setCaption] = useState("");
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function openFilePicker() {
    fileInputRef.current?.click();
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    // Show the picked photo immediately, before the upload finishes.
    setPreviewUrl(URL.createObjectURL(file));
    setUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Couldn't upload that photo.");
      }
      const data = await res.json();
      if (data.type !== "image") {
        throw new Error("Stories can only be photos.");
      }
      setImageUrl(data.url);
    } catch (err: any) {
      setError(err.message ?? "Couldn't upload that photo.");
      setPreviewUrl("");
      setImageUrl("");
    } finally {
      setUploading(false);
    }
  }

  function removePhoto() {
    setImageUrl("");
    setPreviewUrl("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!imageUrl || submitting || uploading) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/stories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageUrl, caption: caption.trim() }),
      });
      if (res.ok) {
        router.push("/feed");
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Couldn't post that story.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 flex justify-center">
        <div className="w-full max-w-md bg-white border border-gray-200 rounded-2xl p-5">
          <h1 className="text-lg font-semibold mb-1">Share a story</h1>
          <p className="text-sm text-gray-500 mb-4">
            Visible to everyone at KenGen for 24 hours, then it disappears.
          </p>

          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />

            {previewUrl ? (
              <div className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt="Story preview"
                  className={`w-full max-h-72 object-cover rounded-xl border border-gray-100 ${
                    uploading ? "opacity-60" : ""
                  }`}
                />
                {uploading && (
                  <span className="absolute inset-0 flex items-center justify-center text-sm text-gray-600 bg-white/60 rounded-xl">
                    Uploading...
                  </span>
                )}
                <button
                  type="button"
                  onClick={removePhoto}
                  aria-label="Remove photo"
                  className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-gray-900/80 text-white text-sm flex items-center justify-center hover:bg-gray-900"
                >
                  ×
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={openFilePicker}
                className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-gray-200 rounded-xl py-10 text-gray-400 hover:border-accent hover:text-accent transition-colors"
              >
                <MediaIcon size={28} />
                <span className="text-sm font-medium">Choose a photo from your device</span>
              </button>
            )}

            <div>
              <label className="text-sm text-gray-600 block mb-1">Caption (optional)</label>
              <input
                type="text"
                placeholder="Say something about it..."
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
              />
            </div>

            {error && <p className="text-xs text-red-600">{error}</p>}

            <button
              type="submit"
              disabled={submitting || uploading || !imageUrl}
              className="bg-accent text-white rounded-full py-2 text-sm font-semibold disabled:opacity-50"
            >
              {submitting ? "Posting..." : "Share to your story"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
