import Nav from "@/components/Nav";
import NewIdeaForm from "@/components/NewIdeaForm";

// Nav is a server-only component (calls getServerSession directly), so it
// can't be rendered from inside a "use client" tree -- keep this page a
// server component and hand the interactive form off to a client component.
export default function NewIdeaPage() {
  return (
    <div className="flex gap-4">
      <Nav />
      <main className="flex-1 min-w-0 py-4 flex justify-center">
        <NewIdeaForm />
      </main>
    </div>
  );
}
