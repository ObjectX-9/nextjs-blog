import Link from "next/link";
import ArticlesClient from "@/app/admin/articles/ArticlesClient";
import PublicContentForm from "@/app/admin/components/PublicContentForm";
import { articleFirstPage } from "@/app/admin/first-page-data";
import { getNoteArticleCategories } from "@/app/articles/note-categories";
import { noteCollections, type NoteCollectionId } from "@/app/articles/note-collections";
import { getNoteTableSource, readNoteArticleTable } from "@/app/api/articles/note-article-table";
import { ARTICLE_CATEGORY_OPTION_SORT, ARTICLE_CATEGORY_SORT } from "@/app/api/articles/list-options";
import type { ContentGroup } from "@/lib/public-content";
import { articleCategoryDb } from "@/utils/db-instances";

export type NotesSearchParams = { category?: string; edit?: string; page?: string };

export default async function NotesAdmin({ collection, groups, searchParams }: {
  collection: NoteCollectionId;
  groups: ContentGroup[];
  searchParams: NotesSearchParams;
}) {
  const editGroup = searchParams.edit === "settings"
    ? groups.find(({ entry }) => !entry)
    : groups.find(({ entry }) => entry && entry.id === searchParams.edit);
  const requestedPage = Number(searchParams.page);
  const { limit } = articleFirstPage;
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 && requestedPage < Number.MAX_SAFE_INTEGER / limit
    ? requestedPage : articleFirstPage.page;

  if (editGroup) {
    const query = { category: searchParams.category || undefined, page };
    return (
      <div className="space-y-4">
        <div className="admin-page-heading">
          <h1>{editGroup.title}</h1>
          <Link href={{ pathname: noteCollections[collection].adminPath, query }} prefetch={false} className="admin-text-link">返回笔记管理</Link>
        </div>
        <PublicContentForm key={searchParams.edit} section="agent-notes" groups={[editGroup]} richMarkdown={editGroup.entry?.role === "note"} />
      </div>
    );
  }

  const source = getNoteTableSource(collection, groups);
  const categories = await articleCategoryDb.find({}, {
    projection: { name: 1, isAdminOnly: 1 }, sort: ARTICLE_CATEGORY_OPTION_SORT,
  });
  const initialCategory = searchParams.category
    ? getNoteArticleCategories(categories, source).find(({ _id, topicId }) =>
      searchParams.category === _id || searchParams.category === topicId,
    )?._id
    : undefined;
  const table = await readNoteArticleTable(collection, groups, categories, {
    filter: {}, categoryId: initialCategory, page, limit, sort: ARTICLE_CATEGORY_SORT,
  });
  return <ArticlesClient
    key={`${collection}:${initialCategory ?? ""}:${page}`}
    initialData={{ table, categories }}
    noteCollection={{ collection, ...source, initialCategory, initialPage: page }}
  />;
}
