import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";
import { DocumentIcon } from "@/components/icons";

const fileTypeStyle: Record<string, string> = {
  pdf: "bg-red-50 text-red-600",
  doc: "bg-blue-50 text-blue-600",
  xlsx: "bg-emerald-50 text-emerald-600",
  image: "bg-purple-50 text-purple-600",
  other: "bg-gray-50 text-gray-500",
};

function timeAgo(date: Date) {
  const mins = Math.round((Date.now() - date.getTime()) / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

export default async function DocumentsPage({
  searchParams,
}: {
  searchParams: { category?: string };
}) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/signin");

  const documents = await prisma.document.findMany({
    orderBy: { createdAt: "desc" },
    include: { uploadedBy: true },
  });

  const categories: string[] = Array.from(
    new Set<string>(
      documents.map((d: { category: string | null }) => d.category).filter((c): c is string => Boolean(c))
    )
  ).sort();
  const activeCategory = searchParams.category;
  const filtered = activeCategory
    ? documents.filter((d: { category: string | null }) => d.category === activeCategory)
    : documents;

  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 max-w-2xl">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-lg font-semibold">Document library</h1>
            <p className="text-xs text-gray-400">Policies, forms, reports, and templates shared across KenGen</p>
          </div>
          <Link
            href="/documents/new"
            className="bg-gradient-to-br from-[#3B2E8C] to-[#F2941D] text-white rounded-full px-4 py-2 text-sm font-semibold hover:opacity-90 transition-opacity shrink-0"
          >
            Share document
          </Link>
        </div>

        {categories.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap mb-3">
            <Link
              href="/documents"
              className={`text-xs px-3 py-1 rounded-full transition-colors ${
                !activeCategory ? "bg-accent text-white" : "bg-gray-50 text-gray-600 hover:bg-gray-100"
              }`}
            >
              All
            </Link>
            {categories.map((c) => (
              <Link
                key={c}
                href={`/documents?category=${encodeURIComponent(c)}`}
                className={`text-xs px-3 py-1 rounded-full transition-colors ${
                  activeCategory === c ? "bg-accent text-white" : "bg-gray-50 text-gray-600 hover:bg-gray-100"
                }`}
              >
                {c}
              </Link>
            ))}
          </div>
        )}

        <div className="flex flex-col gap-2">
          {filtered.length === 0 && (
            <p className="text-sm text-gray-400">No documents shared yet.</p>
          )}
          {filtered.map((doc) => (
            <a
              key={doc.id}
              href={doc.fileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-white border border-gray-200 rounded-2xl p-4 flex items-center gap-3 hover:shadow-sm transition-shadow"
            >
              <span
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  fileTypeStyle[doc.fileType] ?? fileTypeStyle.other
                }`}
              >
                <DocumentIcon size={20} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium truncate">{doc.title}</p>
                <p className="text-xs text-gray-400 truncate">
                  {doc.category ?? "Uncategorized"} · {doc.uploadedBy.name} · {timeAgo(doc.createdAt)}
                </p>
                {doc.description && (
                  <p className="text-xs text-gray-500 mt-0.5 truncate">{doc.description}</p>
                )}
              </div>
            </a>
          ))}
        </div>
      </main>
    </div>
  );
}
