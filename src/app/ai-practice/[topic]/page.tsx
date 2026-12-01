import { notFound } from "next/navigation";
import ResourceCatalog from "@/components/ResourceCatalog";
import { generationKinds, getGenerationCover, getGenerationDownload } from "../generation";
import { getGenerationEntries, getPublicContent, isGenerationSection } from "@/lib/public-content";
import { getPromptText } from "../documents";

export const dynamic = "force-dynamic";
export default async function GenerationTopicPage({ params }: { params: { topic: string } }) {
  const { topic } = params;
  if (!isGenerationSection(topic)) notFound();
  const { groups, values } = await getPublicContent(topic);
  const entries = getGenerationEntries(groups, values);

  const categories = generationKinds.map(({ id, name }) => ({
    id,
    name,
    items: entries.filter((entry) => entry.kind === id).map((entry) => ({
      id: entry.id,
      title: entry.title,
      description: entry.summary,
      href: entry.href || `/ai-practice/${topic}/${entry.id}`,
      imageUrl: getGenerationCover(topic, entry),
      downloadUrl: getGenerationDownload(topic, entry),
      promptText: id === "prompt" && !entry.href ? getPromptText(entry.content) : undefined,
    })),
  }));

  return (
    <ResourceCatalog
      key={topic}
      title={values.title}
      description={values.description}
      allLabel="全部内容"
      searchPlaceholder="搜索 Prompt 或 Skills…"
      categories={categories}
    />
  );
}
