import type { Document, Filter, Sort } from "mongodb";
import type { ArticleTableItem, PaginatedArticles } from "@/app/model/article";
import { articleDb } from "@/utils/db-instances";
import { getArticleTableCount } from "./table-counts";

export async function readAdminArticleTable(
  filter: Filter<Document>,
  page: number,
  limit: number,
  sort: Sort,
): Promise<PaginatedArticles<ArticleTableItem>> {
  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    articleDb.find(filter, {
      skip, limit, sort,
      projection: { _id: 1, title: 1, categoryId: 1, status: 1, order: 1, updatedAt: 1, coverImage: 1 },
    }),
    getArticleTableCount(filter),
  ]);
  return {
    items,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit), hasMore: skip + items.length < total },
  };
}
