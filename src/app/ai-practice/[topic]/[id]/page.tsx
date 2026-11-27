import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import MarkdownRenderer from "@/components/customMdRender/LazyMarkdownRenderer";
import CopyPromptButton from "@/components/CopyPromptButton";
import { generationTopics } from "@/config/ai-practice";
import { getPromptText, readGenerationDocument } from "../../documents";

export default async function GenerationEntryPage({ params }: { params: { topic: string; id: string } }) {
  const topic = generationTopics.find(({ id }) => id === params.topic);
  const entry = topic?.entries.find(({ id, href }) => id === params.id && !href);
  if (!topic || !entry) notFound();

  const content = await readGenerationDocument(topic.id, entry.id);
  const promptText = entry.kind === "prompt" ? getPromptText(content) : undefined;

  return (
    <main className="custom-scrollbar-thin h-screen min-w-0 flex-1 overflow-y-auto bg-white">
      <article className="mx-auto max-w-4xl px-4 pb-24 pt-8 sm:px-6 sm:pt-16">
        <Link href={`/ai-practice/${topic.id}`} className="mb-6 inline-flex items-center gap-2 text-sm text-gray-600 hover:text-black">
          <ArrowLeft size={16} aria-hidden="true" />
          返回{topic.title}
        </Link>
        <header className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b border-gray-200 pb-6">
          <div>
            <h1 className="mb-2 text-2xl font-bold sm:text-3xl">{entry.title}</h1>
            <p className="text-gray-600">{entry.summary}</p>
          </div>
          {promptText && <CopyPromptButton text={promptText} />}
        </header>
        <MarkdownRenderer content={content} imageBasePath={`/ai-practice/${topic.id}/`} />
      </article>
    </main>
  );
}
