import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import MarkdownRenderer from "@/components/customMdRender/LazyMarkdownRenderer";
import { getPublicContent } from "@/lib/public-content";

export const dynamic = "force-dynamic";

export default async function AgentNoteDetails({ params }: { params: { id: string } }) {
  const { groups, values } = await getPublicContent("agent-notes");
  const note = groups.find(({ entry }) => entry?.role === "note" && entry.id === params.id)?.entry;
  if (note?.role !== "note") notFound();

  return (
    <main className="custom-scrollbar-thin h-screen min-w-0 flex-1 overflow-y-auto bg-white">
      <article className="mx-auto max-w-4xl px-4 pb-24 pt-8 sm:px-6 sm:pt-16">
        <Link href={`/agent-notes?category=${note.topicId}`} className="mb-6 inline-flex items-center gap-2 text-sm text-gray-600 hover:text-black">
          <ArrowLeft size={16} aria-hidden="true" />
          返回{values.title}
        </Link>
        <h1 className="mb-2 text-2xl font-bold sm:text-3xl">{values[`${note.id}-title`]}</h1>
        <p className="mb-6 border-b border-gray-200 pb-6 text-gray-600">{values[`${note.id}-summary`]}</p>
        <MarkdownRenderer key={note.id} content={values[`${note.id}-content`]} />
      </article>
    </main>
  );
}
