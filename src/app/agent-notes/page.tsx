import ArticleBrowser from "@/app/articles/components/ArticleBrowser";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { agentNoteExamples, agentNoteTopics } from "./examples";

export default function AgentNotesPage() {
  const topics = agentNoteTopics.map((topic) => {
    const notes = agentNoteExamples.filter(({ topicId }) => topicId === topic.id);
    return {
      ...topic,
      count: notes.length,
      content: (
        <section aria-label="示例笔记" className="mt-4 px-2 pb-16">
          <h3 className="mb-3 text-sm font-medium text-gray-600">示例笔记</h3>
          <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200">
            {notes.map(({ id, title, summary }) => (
              <li key={id}>
                <Link href={`/agent-notes/${id}`} className="flex items-center gap-4 px-4 py-4 hover:bg-gray-50">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-gray-900">{title}</p>
                    <p className="mt-1 text-sm text-gray-600">{summary}</p>
                  </div>
                  <ChevronRight size={16} aria-hidden="true" className="shrink-0 text-gray-500" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ),
    };
  });

  return (
    <ArticleBrowser collection={{ title: "Agent 开发笔记", categoryPrefix: "Agent", topics }} />
  );
}
