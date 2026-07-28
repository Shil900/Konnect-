"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Avatar from "./Avatar";
import ImageCropModal from "./ImageCropModal";

// Tap the avatar (photo or initials) to open the device's own file/photo
// picker, crop/zoom/reposition it in a square viewport, then save --
// no separate "paste a URL" step, and no more hoping the browser's
// automatic object-cover center-crop happened to land on your face.
// Uploads immediately once cropped and saves to the account right away;
// pass `onUploaded` if a parent form also wants to keep its own draft
// state (e.g. Edit Profile) in sync with the new URL.
export default function EditableAvatar({
  url,
  initials,
  size = 64,
  textSize,
  onUploaded,
}: {
  url?: string | null;
  initials?: string | null;
  size?: number;
  textSize?: string;
  onUploaded?: (url: string) => void;
}) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setCropSrc(URL.createObjectURL(file));
  }

  function closeCropModal() {
    if (cropSrc) URL.revokeObjectURL(cropSrc);
    setCropSrc(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleCropped(blob: Blob) {
    closeCropModal();
    const localPreview = URL.createObjectURL(blob);
    setPreview(localPreview);
    setUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", new File([blob], "avatar.jpg", { type: "image/jpeg" }));
      const uploadRes = await fetch("/api/upload", { method: "POST", body: formData });
      if (!uploadRes.ok) {
        const body = await uploadRes.json().catch(() => ({}));
        throw new Error(body.error ?? "Couldn't upload that photo.");
      }
      const { url: uploadedUrl } = await uploadRes.json();

      const patchRes = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatarUrl: uploadedUrl }),
      });
      if (!patchRes.ok) throw new Error("Couldn't save your new photo.");

      onUploaded?.(uploadedUrl);
      router.refresh();
    } catch (err: any) {
      setError(err.message ?? "Couldn't update your photo.");
      setPreview(null);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="relative inline-block">
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        className="relative group block rounded-full"
        title="Tap to change your photo"
        aria-label="Change profile photo"
      >
        <Avatar url={preview ?? url} initials={initials} size={size} textSize={textSize} />
        <span className="absolute inset-0 rounded-full bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
          <span className="opacity-0 group-hover:opacity-100 text-white text-[10px] font-medium transition-opacity">
            Change
          </span>
        </span>
        <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-accent text-white flex items-center justify-center border-2 border-white">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 8a2 2 0 0 1 2-2h1.5l1-2h7l1 2H18a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8Z" />
            <circle cx="12" cy="12.5" r="3.4" />
          </svg>
        </span>
        {uploading && (
          <span className="absolute inset-0 rounded-full bg-white/70 flex items-center justify-center text-[10px] text-gray-600">
            ...
          </span>
        )}
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />
      {error && (
        <p className="absolute top-full left-1/2 -translate-x-1/2 mt-1 text-[10px] text-red-600 whitespace-nowrap">
          {error}
        </p>
      )}
      {cropSrc && <ImageCropModal imageSrc={cropSrc} onCancel={closeCropModal} onCropped={handleCropped} />}
    </div>
  );
}
