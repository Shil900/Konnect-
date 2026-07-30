import Nav from "@/components/Nav";
import NewArticleForm from "@/components/NewArticleForm";

// This page only needs to render the (server-only) Nav and hand off to a
// client component for the interactive form -- Nav calls getServerSession
// directly and can't be rendered from inside a "use client" tree (it broke
// hydration and made the form's submit button do nothing).
export default function NewArticlePage() {
  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 flex justify-center">
        <NewArticleForm />
      </main>
    </div>
  );
}
