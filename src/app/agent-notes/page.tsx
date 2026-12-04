import ArticleBrowser from "@/app/articles/components/ArticleBrowser";
import { getPublicContent } from "@/lib/public-content";

export const dynamic = "force-dynamic";

export default async function AgentNotesPage() {
  const { groups, values } = await getPublicContent("agent-notes");
  const entries = groups.flatMap(({ entry }) => entry ? [entry] : []);
  const topics = entries.flatMap((topic) => {
    if (topic.role !== "note-topic") return [];
    return [{
      id: topic.id,
      sourceName: topic.sourceName,
      name: values[`${topic.id}-name`],
      description: values[`${topic.id}-description`],
      notes: entries.flatMap((entry) => {
        if (entry.role !== "note" || entry.topicId !== topic.id) return [];
        const { id } = entry;
        return [{
          _id: id,
          href: `/agent-notes/${id}`,
          title: values[`${id}-title`],
          summary: values[`${id}-summary`],
        }];
      }),
    }];
  });

  return (
    <ArticleBrowser collection={{
      title: values.title,
      categoryPrefix: values.categoryPrefix,
      notesTitle: values.examplesTitle,
      topics,
    }} />
  );
}
