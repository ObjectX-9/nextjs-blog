import { getContentValues } from "@/lib/public-content";
import { isNoteCollection, noteCollections } from "@/app/articles/note-collections";
import NewArticleEditor from "./NewArticleEditor";

export default async function NewArticlePage({ searchParams }: {
  searchParams: { collection?: string; category?: string };
}) {
  const { collection } = searchParams;
  if (!isNoteCollection(collection)) return <NewArticleEditor />;

  const config = noteCollections[collection];
  const categoryPrefix = collection === "agent-notes"
    ? (await getContentValues(collection)).categoryPrefix ?? config.categoryPrefix
    : config.categoryPrefix;
  return <NewArticleEditor categoryPrefix={categoryPrefix} initialCategory={searchParams.category} listPath={config.adminPath} />;
}
