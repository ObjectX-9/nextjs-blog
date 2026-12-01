import ArticleBrowser from "@/app/articles/components/ArticleBrowser";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { getPublicContent } from "@/lib/public-content";

export const dynamic = "force-dynamic";

export default async function AgentNotesPage() {
  const { groups, values } = await getPublicContent("agent-notes");
  const entries = groups.flatMap(({ entry }) => entry ? [entry] : []);
  const topics = entries.flatMap((topic) => {
    if (topic.role !== "note-topic") return [];
    const notes = entries.filter((entry) => entry.role === "note" && entry.topicId === topic.id);
    return [{
      id: topic.id,
      sourceName: topic.sourceName,
      name: values[`${topic.id}-name`],
      description: values[`${topic.id}-description`],
      count: notes.length,
      content: (
        <section aria-label={values.examplesTitle} className="mt-4 px-2 pb-16">
          <h3 className="mb-3 text-sm font-medium text-gray-600">{values.examplesTitle}</h3>
          <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200">
            {notes.map(({ id }) => (
              <li key={id}>
                <Link href={`/agent-notes/${id}`} className="flex items-center gap-4 px-4 py-4 hover:bg-gray-50">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-gray-900">{values[`${id}-title`]}</p>
                    <p className="mt-1 text-sm text-gray-600">{values[`${id}-summary`]}</p>
                  </div>
                  <ChevronRight size={16} aria-hidden="true" className="shrink-0 text-gray-500" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ),
    }];
  });

  return (
    <ArticleBrowser collection={{ title: values.title, categoryPrefix: values.categoryPrefix, topics }} />
  );
}
