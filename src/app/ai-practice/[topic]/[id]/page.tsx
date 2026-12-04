import Link from "next/link";
import { notFound } from "next/navigation";
import { posix } from "node:path";
import { ArrowLeft, Download } from "lucide-react";
import MarkdownRenderer from "@/components/customMdRender/LazyMarkdownRenderer";
import CopyPromptButton from "@/components/CopyPromptButton";
import { Button } from "@/components/ui/button";
import { generationArchiveImageUrl, getGenerationDownload } from "../../generation";
import { getGenerationArchiveReadme } from "@/lib/generation-skill-archives";
import { getGenerationEntries, getPublicContent, isGenerationSection } from "@/lib/public-content";
import { getPromptText } from "../../documents";

export const dynamic = "force-dynamic";

export default async function GenerationEntryPage({ params }: { params: { topic: string; id: string } }) {
  const { topic, id } = params;
  if (topic === "materials" || !isGenerationSection(topic)) notFound();
  const { groups, values } = await getPublicContent(topic);
  const entry = getGenerationEntries(groups, values).find((item) => item.id === id);
  if (!entry || entry.href) notFound();

  let content = entry.content;
  let imageBasePath = `/ai-practice/${topic}/`;
  if (!content.trim() && entry.archive) {
    const { id: archiveId, readmePath } = entry.archive;
    content = await getGenerationArchiveReadme(topic, id, archiveId) ?? "";
    const directory = posix.dirname(readmePath);
    imageBasePath = generationArchiveImageUrl(topic, id, archiveId, directory === "." ? "" : `${directory}/`);
  }
  const download = getGenerationDownload(topic, entry);
  const promptText = entry.kind === "prompt" ? getPromptText(content) : undefined;

  return (
    <main className="custom-scrollbar-thin h-screen min-w-0 flex-1 overflow-y-auto bg-white">
      <article className="blog-reading-column mx-auto max-w-4xl px-4 pb-24 pt-8 sm:px-6 sm:pt-16">
        <Link href={`/ai-practice/${topic}`} className="mb-6 inline-flex items-center gap-2 text-sm text-gray-600 hover:text-black">
          <ArrowLeft size={16} aria-hidden="true" />
          返回{values.title}
        </Link>
        <header className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b border-gray-200 pb-6">
          <div>
            <h1 className="mb-2 text-2xl font-bold sm:text-3xl">{entry.title}</h1>
            <p className="text-gray-600">{entry.summary}</p>
          </div>
          {promptText && <CopyPromptButton text={promptText} />}
          {download && entry.kind === "skill" && (
            <Button asChild>
              <a href={download} download><Download size={16} aria-hidden="true" /> 下载 Skill</a>
            </Button>
          )}
        </header>
        <MarkdownRenderer content={content} imageBasePath={imageBasePath} />
      </article>
    </main>
  );
}
