import { notFound } from "next/navigation";
import ResourceCatalog from "@/components/ResourceCatalog";
import { generationTopics } from "@/config/ai-practice";
import { getPromptText, readGenerationDocument } from "../documents";

const sections = [
  { kind: "prompt", title: "Prompt" },
  { kind: "skill", title: "Skills" },
] as const;

export const dynamicParams = false;

export function generateStaticParams() {
  return generationTopics.map(({ id }) => ({ topic: id }));
}

export default async function GenerationTopicPage({ params }: { params: { topic: string } }) {
  const topic = generationTopics.find(({ id }) => id === params.topic);
  if (!topic) notFound();

  const categories = await Promise.all(sections.map(async ({ kind, title }) => ({
    id: kind,
    name: title,
    items: await Promise.all(topic.entries.filter((entry) => entry.kind === kind).map(async (entry) => ({
      id: entry.id,
      title: entry.title,
      description: entry.summary,
      href: entry.href ?? `/ai-practice/${topic.id}/${entry.id}`,
      imageUrl: entry.imageUrl,
      downloadUrl: entry.downloadUrl,
      promptText: kind === "prompt" && !entry.href
        ? getPromptText(await readGenerationDocument(topic.id, entry.id))
        : undefined,
    }))),
  })));

  return (
    <ResourceCatalog
      key={topic.id}
      title={topic.title}
      description={topic.description}
      allLabel="全部内容"
      searchPlaceholder="搜索 Prompt 或 Skills…"
      categories={categories}
    />
  );
}
