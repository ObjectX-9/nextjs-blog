import { notFound } from "next/navigation";
import ArticleReader from "@/app/articles/components/ArticleReader";
import { getPublicContent } from "@/lib/public-content";

export const dynamic = "force-dynamic";

export default async function AgentNoteDetails({ params }: { params: { id: string } }) {
  const { groups, values } = await getPublicContent("agent-notes");
  const note = groups.find(({ entry }) => entry?.role === "note" && entry.id === params.id)?.entry;
  if (note?.role !== "note") notFound();

  return (
    <ArticleReader key={note.id} note={{
      title: values[`${note.id}-title`],
      summary: values[`${note.id}-summary`],
      content: values[`${note.id}-content`],
      backHref: `/agent-notes?category=${encodeURIComponent(note.topicId)}`,
      backLabel: `返回${values.title}`,
    }} />
  );
}
