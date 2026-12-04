import type { Document, Filter, Sort } from "mongodb";
import { getNoteArticleCategories } from "@/app/articles/note-categories";
import { noteCollections, type NoteCollectionId } from "@/app/articles/note-collections";
import { ArticleStatus, type ArticleCategoryOption, type ArticleTableItem } from "@/app/model/article";
import type { ContentGroup } from "@/lib/public-content";
import { readAdminArticleTable } from "./admin-table-page";

export function getNoteTableSource(collection: NoteCollectionId, groups: ContentGroup[]) {
  const settings = groups.find(({ entry }) => !entry);
  const categoryPrefix = settings?.fields.find(({ key }) => key === "categoryPrefix")?.value ?? noteCollections[collection].categoryPrefix;
  const topics = groups.flatMap(({ entry, fields }) => entry?.role === "note-topic" ? [{
    id: entry.id,
    sourceName: entry.sourceName,
    name: fields.find(({ key }) => key === `${entry.id}-name`)?.value ?? entry.sourceName,
  }] : []);
  return { categoryPrefix, topics };
}

export async function readNoteArticleTable(
  collection: NoteCollectionId,
  groups: ContentGroup[],
  categories: ArticleCategoryOption[],
  { filter, categoryId, search, status, page, limit, sort }: {
    filter: Filter<Document>;
    categoryId?: string;
    search?: string;
    status?: string;
    page: number;
    limit: number;
    sort: Sort;
  },
) {
  const options = getNoteArticleCategories(categories, getNoteTableSource(collection, groups));
  const selected = categoryId
    ? options.filter((option) => option._id === categoryId || option.topicId === categoryId)
    : options;
  const articleCategoryIds = selected.flatMap(({ articleCategoryId }) => articleCategoryId ? [articleCategoryId] : []);
  const byTopic = new Map(selected.flatMap((option) => option.topicId ? [[option.topicId, option._id] as const] : []));
  const searchTerm = search?.toLowerCase();
  const examples: ArticleTableItem[] = status && status !== ArticleStatus.PUBLISHED ? [] : groups.flatMap(({ entry, fields }) => {
    if (entry?.role !== "note") return [];
    const categoryIdForNote = byTopic.get(entry.topicId);
    const title = fields.find(({ key }) => key === `${entry.id}-title`)?.value ?? "";
    if (!categoryIdForNote || (searchTerm && !title.toLowerCase().includes(searchTerm))) return [];

    const params = new URLSearchParams({ edit: entry.id, page: String(page) });
    if (categoryId) params.set("category", categoryId);
    return [{
      _id: `example-${entry.id}`,
      title,
      categoryId: categoryIdForNote,
      status: ArticleStatus.PUBLISHED,
      editHref: `${noteCollections[collection].adminPath}?${params}`,
    }];
  });
  const table = articleCategoryIds.length
    ? await readAdminArticleTable({ ...filter, categoryId: { $in: articleCategoryIds } }, page, limit, sort)
    : undefined;
  const articles = table?.items ?? [];
  const articleTotal = table?.pagination.total ?? 0;
  const skip = (page - 1) * limit;
  const exampleOffset = Math.max(0, skip - articleTotal);
  const items = [...articles, ...examples.slice(exampleOffset, exampleOffset + limit - articles.length)];
  const total = articleTotal + examples.length;
  return { items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit), hasMore: skip + items.length < total } };
}
