"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Nav from "@/components/Nav";

const categories = ["Company News", "Technical", "Safety", "CSR", "Achievements"];

export default function NewArticlePage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [coverImageUrl, setCoverImageUrl] = useState("");
  const [content, setContent] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !content.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/articles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          content: content.trim(),
          coverImageUrl: coverImageUrl.trim(),
          category,
        }),
      });
      if (res.ok) {
        const article = await res.json();
        router.push(`/articles/${article.id}`);
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Couldn't publish that article.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 flex justify-center">
        <div className="w-full max-w-2xl bg-white border border-gray-200 rounded-2xl p-6">
          <h1 className="text-lg font-semibold mb-1">Write an article</h1>
          <p className="text-sm text-gray-500 mb-5">
            Share company news, a technical write-up, or a feature story with everyone at KenGen.
          </p>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div>
              <label className="text-sm text-gray-600 block mb-1">Title</label>
              <input
                type="text"
                required
                placeholder="e.g. Olkaria V hits full commissioning capacity"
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
                className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
              >
                <option value="">No category</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-sm text-gray-600 block mb-1">Cover image URL (optional)</label>
              <input
                type="url"
                placeholder="https://..."
                value={coverImageUrl}
                onChange={(e) => setCoverImageUrl(e.target.value)}
                className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm"
              />
              {coverImageUrl.trim() && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={coverImageUrl}
                  alt="Cover preview"
                  className="w-full max-h-56 object-cover rounded-xl border border-gray-100 mt-2"
                />
              )}
            </div>

            <div>
              <label className="text-sm text-gray-600 block mb-1">Article content</label>
              <textarea
                required
                rows={12}
                placeholder="Write your article here. Separate paragraphs with a blank line."
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm resize-y"
              />
            </div>

            {error && <p className="text-xs text-red-600">{error}</p>}

            <button
              type="submit"
              disabled={submitting || !title.trim() || !content.trim()}
              className="bg-accent text-white rounded-full py-2.5 text-sm font-semibold disabled:opacity-50 self-start px-6"
            >
              {submitting ? "Publishing..." : "Publish article"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
