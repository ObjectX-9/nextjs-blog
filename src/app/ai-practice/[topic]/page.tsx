import { notFound, redirect } from "next/navigation";
import ResourceCatalog from "@/components/ResourceCatalog";
import { generationKinds, getGenerationCover, getGenerationDownload, materialsPath, uncategorizedGeneration } from "../generation";
import { getGenerationEntries, getPublicContent, isGenerationSection } from "@/lib/public-content";
import { getPromptText } from "../documents";

export const dynamic = "force-dynamic";
export default async function GenerationTopicPage({ params }: { params: { topic: string } }) {
  const { topic } = params;
  if (topic === "materials") redirect(materialsPath());
  if (!isGenerationSection(topic)) notFound();
  const { groups, values, generationCategories } = await getPublicContent(topic);
  const entries = getGenerationEntries(groups, values);
  const cards = entries.map((entry) => ({
    kind: entry.kind,
    categoryId: entry.categoryId ?? uncategorizedGeneration.id,
    item: {
      id: entry.id,
      title: entry.title,
      description: entry.summary,
      href: entry.href || `/ai-practice/${topic}/${entry.id}`,
      imageUrl: getGenerationCover(topic, entry),
      downloadUrl: getGenerationDownload(topic, entry),
      promptText: entry.kind === "prompt" && !entry.href ? getPromptText(entry.content) : undefined,
    },
  }));
  const categories = generationKinds.map(({ id, name }) => ({
    id, name,
    items: cards.filter(({ kind }) => kind === id).map(({ item }) => item),
  }));
  const additionalCategories = generationCategories.length ? [...generationCategories, uncategorizedGeneration].map(({ id, name }) => ({
    id, name,
    items: cards.filter(({ categoryId }) => categoryId === id).map(({ item }) => item),
  })) : [];

  return (
    <ResourceCatalog
      key={topic}
      title={values.title}
      description={values.description}
      allLabel="全部内容"
      searchPlaceholder="搜索 Prompt 或 Skills…"
      categories={categories}
      additionalCategories={additionalCategories}
    />
  );
}
