import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";

// Accepts an uploaded file (picked from the device's own file/photo picker)
// and saves it under public/uploads, returning a URL the rest of the app
// can use as a post attachment. Saving to the local filesystem works great
// for this locally-run app; if this ever gets deployed to a serverless
// host with an ephemeral filesystem, swap this for an object-storage
// upload (S3, Cloudinary, etc.) instead.
//
// Supports three attachment kinds so posts (and circulars) can carry
// photos, videos, or PDF documents:
const KIND_RULES: Record<string, { test: (mime: string) => boolean; maxSize: number; ext: RegExp; fallbackExt: string }> = {
  image: {
    test: (mime) => mime.startsWith("image/"),
    maxSize: 8 * 1024 * 1024, // 8MB
    ext: /^\.(jpe?g|png|gif|webp|avif)$/i,
    fallbackExt: ".jpg",
  },
  video: {
    test: (mime) => mime.startsWith("video/"),
    maxSize: 100 * 1024 * 1024, // 100MB
    ext: /^\.(mp4|webm|mov|m4v)$/i,
    fallbackExt: ".mp4",
  },
  pdf: {
    test: (mime) => mime === "application/pdf",
    maxSize: 20 * 1024 * 1024, // 20MB
    ext: /^\.pdf$/i,
    fallbackExt: ".pdf",
  },
  // The remaining kinds only ever get used by the document-sharing library
  // (see /api/documents), never by post/story attachments -- so they're
  // additive and don't change behavior for anything already using this
  // endpoint.
  doc: {
    test: (mime) =>
      mime === "application/msword" ||
      mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    maxSize: 20 * 1024 * 1024,
    ext: /^\.docx?$/i,
    fallbackExt: ".docx",
  },
  xlsx: {
    test: (mime) =>
      mime === "application/vnd.ms-excel" ||
      mime === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    maxSize: 20 * 1024 * 1024,
    ext: /^\.xlsx?$/i,
    fallbackExt: ".xlsx",
  },
  // Course module/learning materials additionally accept slides, audio,
  // and zipped course packages, none of which post/document uploads need.
  ppt: {
    test: (mime) =>
      mime === "application/vnd.ms-powerpoint" ||
      mime === "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    maxSize: 40 * 1024 * 1024,
    ext: /^\.pptx?$/i,
    fallbackExt: ".pptx",
  },
  audio: {
    test: (mime) => mime.startsWith("audio/"),
    maxSize: 40 * 1024 * 1024,
    ext: /^\.(mp3|wav|m4a|ogg)$/i,
    fallbackExt: ".mp3",
  },
  zip: {
    test: (mime) => mime === "application/zip" || mime === "application/x-zip-compressed",
    maxSize: 100 * 1024 * 1024,
    ext: /^\.zip$/i,
    fallbackExt: ".zip",
  },
  // Deliberately NOT a catch-all -- this used to accept any MIME type and
  // any extension (test: () => true, ext: /.*/), which meant an uploaded
  // .html or .svg file would be saved with its original extension and
  // served back verbatim by Next's static file handler at /uploads/<id>.html
  // -- a browser opening that URL directly would execute it as a page
  // (stored XSS via file upload). Restricted to a real allowlist of inert
  // document formats; anything else gets rejected rather than silently
  // trusted.
  other: {
    test: (mime) =>
      mime === "text/plain" ||
      mime === "text/csv" ||
      mime === "application/rtf" ||
      mime === "application/json" ||
      mime === "application/vnd.oasis.opendocument.text" ||
      mime === "application/vnd.oasis.opendocument.spreadsheet" ||
      mime === "application/vnd.oasis.opendocument.presentation" ||
      mime === "application/octet-stream",
    maxSize: 20 * 1024 * 1024,
    ext: /^\.(txt|csv|rtf|odt|ods|odp|json)$/i,
    fallbackExt: ".txt",
  },
};

// Belt-and-suspenders on top of the per-kind extension allowlists above:
// no upload, in any context, is ever allowed to keep an extension that a
// browser or server might treat as executable/renderable-as-a-page. This
// guards against a future kind being added with too-permissive rules, not
// just the "other" kind fixed above.
const DANGEROUS_EXT = /\.(html?|xhtml|svg|xml|js|mjs|cjs|jsx|ts|tsx|php\d?|phtml|asp|aspx|jsp|jspx|exe|sh|bash|bat|cmd|com|msi|dll|apk|jar|py|rb|pl|cgi|wasm)$/i;

// Post/story attachments stay limited to image/video/pdf (unchanged
// behavior); the document-sharing library and course materials opt in to
// wider sets via formData's "context" field.
const ALLOWED_KINDS: Record<string, Array<keyof typeof KIND_RULES>> = {
  post: ["image", "video", "pdf"],
  document: ["pdf", "doc", "xlsx", "image", "other"],
  course: ["image", "video", "pdf", "doc", "xlsx", "ppt", "audio", "zip", "other"],
  // In-meeting chat file sharing -- deliberately wide, matching the
  // original spec's "PDF, Word, Excel, PowerPoint, Images, Videos".
  meeting: ["image", "video", "pdf", "doc", "xlsx", "ppt", "audio", "zip", "other"],
};

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const formData = await req.formData();
  const file = formData.get("file");
  const context = (formData.get("context") as string) || "post";
  const allowed = ALLOWED_KINDS[context] ?? ALLOWED_KINDS.post;

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }

  const kind = allowed.find((k) => KIND_RULES[k].test(file.type));
  if (!kind) {
    return NextResponse.json(
      {
        error:
          context === "document" || context === "course" || context === "meeting"
            ? "Unsupported file type."
            : "Unsupported file type. Photos, videos, and PDFs are supported.",
      },
      { status: 400 }
    );
  }

  const rule = KIND_RULES[kind];
  if (file.size > rule.maxSize) {
    const mb = Math.round(rule.maxSize / (1024 * 1024));
    return NextResponse.json({ error: `That ${kind} is too large (max ${mb}MB)` }, { status: 400 });
  }

  const ext = path.extname(file.name || "");
  if (DANGEROUS_EXT.test(ext)) {
    return NextResponse.json(
      { error: "That file type can't be uploaded for security reasons." },
      { status: 400 }
    );
  }
  const safeExt = rule.ext.test(ext) ? ext : rule.fallbackExt;
  const filename = `${randomUUID()}${safeExt}`;

  const uploadsDir = path.join(process.cwd(), "public", "uploads");
  await fs.mkdir(uploadsDir, { recursive: true });

  const bytes = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(path.join(uploadsDir, filename), bytes);

  return NextResponse.json(
    { url: `/uploads/${filename}`, type: kind, name: file.name || filename },
    { status: 201 }
  );
}
