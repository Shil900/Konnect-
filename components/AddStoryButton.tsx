"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

// The "Your story" bubble in the Stories bar. Tapping it opens the
// device's own file/photo picker directly and posts the story as soon as
// a photo is picked -- no intermediate "paste a URL" or "choose a file"
// page, matching the same tap-to-upload pattern used for profile photos
// (see EditableAvatar) and the post composer's media button.
export default function AddStoryButton({
  hasOwnStory,
  ownStoryImageUrl,
}: {
  hasOwnStory: boolean;
  ownStoryImageUrl?: string | null;
}) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setPreview(URL.createObjectURL(file));
    setUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      const uploadRes = await fetch("/api/upload", { method: "POST", body: formData });
      if (!uploadRes.ok) {
        const body = await uploadRes.json().catch(() => ({}));
        throw new Error(body.error ?? "Couldn't upload that photo.");
      }
      const uploaded = await uploadRes.json();
      if (uploaded.type !== "image") {
        throw new Error("Stories can only be photos.");
      }

      const storyRes = await fetch("/api/stories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageUrl: uploaded.url }),
      });
      if (!storyRes.ok) {
        const body = await storyRes.json().catch(() => ({}));
        throw new Error(body.error ?? "Couldn't post that story.");
      }

      router.refresh();
    } catch (err: any) {
      setError(err.message ?? "Couldn't post that story.");
      setPreview(null);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  const displayImage = preview ?? ownStoryImageUrl;

  return (
    <div className="flex flex-col items-center gap-1 shrink-0 w-16 relative">
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        className="relative group"
        title="Add to your story"
        aria-label="Add to your story"
      >
        <div
          className={`w-14 h-14 rounded-full flex items-center justify-center p-[2px] ${
            hasOwnStory || preview
              ? "bg-gradient-to-tr from-kengenOrange via-pink-500 to-accent"
              : "bg-gray-100"
          }`}
        >
          {displayImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={displayImage}
              alt="Your story"
              className={`w-full h-full rounded-full object-cover border-2 border-white ${
                uploading ? "opacity-60" : ""
              }`}
            />
          ) : (
            <div className="w-full h-full rounded-full bg-white flex items-center justify-center text-lg text-gray-400">
              +
            </div>
          )}
        </div>
        <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-accent text-white flex items-center justify-center border-2 border-white text-xs leading-none">
          +
        </span>
        {uploading && (
          <span className="absolute inset-0 rounded-full bg-white/70 flex items-center justify-center text-[10px] text-gray-600">
            ...
          </span>
        )}
      </button>
      <span className="text-[11px] text-gray-600 truncate w-full text-center">Your story</span>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />
      {error && (
        <p className="absolute top-full mt-1 text-[10px] text-red-600 whitespace-nowrap z-10">
          {error}
        </p>
      )}
    </div>
  );
}
