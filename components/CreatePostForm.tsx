"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { MediaIcon, DocumentIcon } from "./icons";

type MediaType = "image" | "video" | "pdf";

export default function CreatePostForm({
  groupId,
  isAdmin = false,
  onPosted,
}: {
  groupId?: string;
  isAdmin?: boolean;
  // Called after a successful post, in addition to the router.refresh()
  // below -- lets a modal/popup composer (see PostComposerModal) close
  // itself and navigate to the Feed so the new post is actually visible,
  // even when posting from a page that doesn't render the feed itself.
  onPosted?: () => void;
}) {
  const router = useRouter();
  const { data: session } = useSession();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [content, setContent] = useState("");
  const [mediaUrl, setMediaUrl] = useState("");
  const [mediaType, setMediaType] = useState<MediaType | "">("");
  const [mediaName, setMediaName] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isCircular, setIsCircular] = useState(false);
  const [isEmergency, setIsEmergency] = useState(false);
  const [isPoll, setIsPoll] = useState(false);
  const [pollOptions, setPollOptions] = useState(["", ""]);
  const [shareToTikTok, setShareToTikTok] = useState(false);
  const [tiktokNotice, setTiktokNotice] = useState<string | null>(null);

  const initials = (session?.user?.name ?? "?").slice(0, 2).toUpperCase();

  function openFilePicker() {
    fileInputRef.current?.click();
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    // Show an instant local preview for photos/videos before the upload
    // finishes. PDFs don't get a visual preview -- just a filename chip.
    if (file.type.startsWith("image/") || file.type.startsWith("video/")) {
      setPreviewUrl(URL.createObjectURL(file));
    } else {
      setPreviewUrl("");
    }
    setMediaName(file.name);
    setUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Couldn't upload that file.");
      }
      const data = await res.json();
      setMediaUrl(data.url);
      setMediaType(data.type);
      setMediaName(data.name ?? file.name);
    } catch (err: any) {
      setError(err.message ?? "Couldn't upload that file.");
      setPreviewUrl("");
      setMediaUrl("");
      setMediaType("");
      setMediaName("");
    } finally {
      setUploading(false);
    }
  }

  function removeMedia() {
    setMediaUrl("");
    setMediaType("");
    setMediaName("");
    setPreviewUrl("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  const circularBlocked = isCircular && mediaType !== "pdf";
  const trimmedPollOptions = pollOptions.map((o) => o.trim()).filter(Boolean);
  const pollBlocked = isPoll && trimmedPollOptions.length < 2;

  function updatePollOption(index: number, value: string) {
    setPollOptions((opts) => opts.map((o, i) => (i === index ? value : o)));
  }

  function addPollOption() {
    setPollOptions((opts) => (opts.length < 6 ? [...opts, ""] : opts));
  }

  function removePollOption(index: number) {
    setPollOptions((opts) => (opts.length > 2 ? opts.filter((_, i) => i !== index) : opts));
  }

  function resetSpecialKind() {
    setIsCircular(false);
    setIsEmergency(false);
    setIsPoll(false);
    setPollOptions(["", ""]);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim() || submitting || uploading || circularBlocked || pollBlocked) return;
    setSubmitting(true);
    setError(null);
    try {
      const kind = isCircular ? "circular" : isEmergency ? "emergency" : isPoll ? "poll" : undefined;
      const res = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content,
          groupId,
          kind,
          mediaUrl: mediaUrl || undefined,
          mediaType: mediaType || undefined,
          mediaName: mediaName || undefined,
          pollOptions: isPoll ? trimmedPollOptions : undefined,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Couldn't post that. Try again.");
      }

      // Best-effort, and deliberately doesn't block or fail the post
      // itself -- same "optional integration shouldn't sink the main
      // action" rule used for course-publish emails. Any failure (not
      // connected, no public URL yet, etc.) just shows as a small notice.
      if (shareToTikTok && mediaType === "video" && mediaUrl) {
        try {
          const ttRes = await fetch("/api/tiktok/post", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ videoUrl: mediaUrl, title: content.slice(0, 150) }),
          });
          if (!ttRes.ok) {
            const ttBody = await ttRes.json().catch(() => ({}));
            setTiktokNotice(ttBody.error ?? "Posted here, but couldn't send it to TikTok.");
          } else {
            setTiktokNotice("Sent to TikTok -- it'll appear as a draft in the @kengenkenya inbox to review and publish.");
          }
        } catch {
          setTiktokNotice("Posted here, but couldn't send it to TikTok.");
        }
      }

      setContent("");
      resetSpecialKind();
      removeMedia();
      setShareToTikTok(false);
      router.refresh();
      onPosted?.();
    } catch (err: any) {
      setError(err.message ?? "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white border border-gray-200 rounded-2xl p-4"
    >
      <div className="flex gap-3">
        <div className="w-11 h-11 rounded-full bg-blue-50 flex items-center justify-center text-sm font-semibold text-accent shrink-0">
          {initials}
        </div>
        <div className="flex-1 min-w-0">
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={
              isCircular
                ? "Summarize this circular..."
                : isEmergency
                ? "Describe the emergency..."
                : isPoll
                ? "Ask your question..."
                : "What's happening at KenGen?"
            }
            rows={2}
            className="w-full border-none focus:ring-0 outline-none px-0 py-1.5 text-[15px] resize-none placeholder:text-gray-400"
          />

          {previewUrl && mediaType === "image" && (
            <div className="relative mb-2 mt-1 inline-block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt="Selected photo preview"
                className={`max-h-56 rounded-xl border border-gray-100 object-cover ${
                  uploading ? "opacity-60" : ""
                }`}
              />
              {uploading && (
                <span className="absolute inset-0 flex items-center justify-center text-xs text-gray-600 bg-white/60 rounded-xl">
                  Uploading...
                </span>
              )}
              <button
                type="button"
                onClick={removeMedia}
                aria-label="Remove media"
                className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-gray-900/80 text-white text-xs flex items-center justify-center hover:bg-gray-900"
              >
                ×
              </button>
            </div>
          )}

          {previewUrl && mediaType === "video" && (
            <div className="relative mb-2 mt-1 inline-block">
              <video
                src={previewUrl}
                controls
                className={`max-h-56 rounded-xl border border-gray-100 ${uploading ? "opacity-60" : ""}`}
              />
              {uploading && (
                <span className="absolute inset-0 flex items-center justify-center text-xs text-gray-600 bg-white/60 rounded-xl pointer-events-none">
                  Uploading...
                </span>
              )}
              <button
                type="button"
                onClick={removeMedia}
                aria-label="Remove media"
                className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-gray-900/80 text-white text-xs flex items-center justify-center hover:bg-gray-900"
              >
                ×
              </button>
            </div>
          )}

          {mediaName && (mediaType === "pdf" || (!mediaType && uploading)) && (
            <div className="relative mb-2 mt-1 flex items-center gap-2 border border-gray-200 rounded-xl px-3 py-2 max-w-xs">
              <DocumentIcon size={18} className="text-gray-400 shrink-0" />
              <span className="text-xs text-gray-600 truncate flex-1">
                {uploading ? "Uploading..." : mediaName}
              </span>
              <button
                type="button"
                onClick={removeMedia}
                aria-label="Remove media"
                className="text-gray-400 hover:text-gray-700 text-sm shrink-0"
              >
                ×
              </button>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*,application/pdf"
            onChange={handleFileChange}
            className="hidden"
          />

          {isAdmin && mediaType === "video" && (
            <label className="flex items-center gap-2 mt-1 mb-1 text-xs text-gray-500 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={shareToTikTok}
                onChange={(e) => setShareToTikTok(e.target.checked)}
                className="rounded"
              />
              Also share to TikTok (@kengenkenya)
            </label>
          )}

          {isAdmin && (
            <label className="flex items-center gap-2 mt-1 mb-1 text-xs text-gray-500 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isCircular}
                onChange={(e) => {
                  setIsCircular(e.target.checked);
                  if (e.target.checked) {
                    setIsEmergency(false);
                    setIsPoll(false);
                  }
                }}
                className="rounded"
              />
              Post as an official circular
              {isCircular && (
                <span className={circularBlocked ? "text-amber-600" : "text-emerald-600"}>
                  {circularBlocked ? "· attach a PDF to publish" : "· PDF attached"}
                </span>
              )}
            </label>
          )}

          {isAdmin && (
            <label className="flex items-center gap-2 mt-1 mb-1 text-xs text-gray-500 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isEmergency}
                onChange={(e) => {
                  setIsEmergency(e.target.checked);
                  if (e.target.checked) {
                    setIsCircular(false);
                    setIsPoll(false);
                  }
                }}
                className="rounded"
              />
              Send as an emergency alert
              {isEmergency && <span className="text-red-600">· notifies every employee</span>}
            </label>
          )}

          <label className="flex items-center gap-2 mt-1 mb-1 text-xs text-gray-500 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isPoll}
              onChange={(e) => {
                setIsPoll(e.target.checked);
                if (e.target.checked) {
                  setIsCircular(false);
                  setIsEmergency(false);
                }
              }}
              className="rounded"
            />
            Add a poll
          </label>

          {isPoll && (
            <div className="flex flex-col gap-1.5 mb-2 mt-1">
              {pollOptions.map((opt, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={opt}
                    onChange={(e) => updatePollOption(i, e.target.value)}
                    placeholder={`Option ${i + 1}`}
                    maxLength={80}
                    className="flex-1 border border-gray-200 rounded-md px-2.5 py-1.5 text-sm"
                  />
                  {pollOptions.length > 2 && (
                    <button
                      type="button"
                      onClick={() => removePollOption(i)}
                      aria-label="Remove option"
                      className="text-gray-400 hover:text-gray-700 text-sm shrink-0"
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}
              {pollOptions.length < 6 && (
                <button
                  type="button"
                  onClick={addPollOption}
                  className="text-xs text-accent font-medium self-start"
                >
                  + Add option
                </button>
              )}
              {pollBlocked && <p className="text-xs text-amber-600">Add at least 2 options to publish.</p>}
            </div>
          )}

          <div className="flex items-center justify-between border-t border-gray-100 pt-2 mt-1">
            <button
              type="button"
              onClick={openFilePicker}
              className={`p-2 rounded-full hover:bg-blue-50 transition-colors ${
                mediaUrl ? "text-accent" : "text-gray-400"
              }`}
              title="Add a photo, video, or PDF from your device"
              aria-label="Add a photo, video, or PDF from your device"
            >
              <MediaIcon size={20} />
            </button>
            <div className="flex items-center gap-3">
              {tiktokNotice && <p className="text-xs text-gray-500">{tiktokNotice}</p>}
              {error && <p className="text-xs text-red-600">{error}</p>}
              <button
                type="submit"
                disabled={submitting || uploading || !content.trim() || circularBlocked || pollBlocked}
                className="bg-accent text-white rounded-full px-5 py-1.5 text-sm font-semibold disabled:opacity-50"
              >
                {submitting
                  ? "Posting..."
                  : isCircular
                  ? "Publish circular"
                  : isEmergency
                  ? "Send alert"
                  : "Post"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
