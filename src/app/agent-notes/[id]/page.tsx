import { readFile } from "node:fs/promises";
import { join } from "node:path";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import MarkdownRenderer from "@/components/customMdRender/LazyMarkdownRenderer";
import { agentNoteExamples } from "../examples";

export const dynamicParams = false;

export function generateStaticParams() {
  return agentNoteExamples.map(({ id }) => ({ id }));
}

export default async function AgentNoteDetails({ params }: { params: { id: string } }) {
  const note = agentNoteExamples.find(({ id }) => id === params.id);
  if (!note) notFound();

  const content = await readFile(join(process.cwd(), "public", "agent-notes", `${note.id}.md`), "utf8");

  return (
    <main className="custom-scrollbar-thin h-screen min-w-0 flex-1 overflow-y-auto bg-white">
      <article className="mx-auto max-w-4xl px-4 pb-24 pt-8 sm:px-6 sm:pt-16">
        <Link href={`/agent-notes?category=${note.topicId}`} className="mb-6 inline-flex items-center gap-2 text-sm text-gray-600 hover:text-black">
          <ArrowLeft size={16} aria-hidden="true" />
          返回 Agent 开发笔记
        </Link>
        <h1 className="mb-2 text-2xl font-bold sm:text-3xl">{note.title}</h1>
        <p className="mb-6 border-b border-gray-200 pb-6 text-gray-600">{note.summary}</p>
        <MarkdownRenderer key={note.id} content={content} />
      </article>
    </main>
  );
}
