import { BOOKMARK_TABLE_PAGE_SIZE, type BookmarkTablePage, type IBookmark } from '@/app/model/bookmark';
import { bookmarkCategoryDb, bookmarkDb } from '@/utils/db-instances';
import { getBookmarkCategoryCounts, queryBookmarkCategoryCounts } from './category-counts';

const pageSize = BOOKMARK_TABLE_PAGE_SIZE;
const projection = { _id: 1, title: 1, url: 1, description: 1, imageUrl: 1, categoryId: 1 };
const recent = { createdAt: -1, _id: -1 } as const;

export async function getBookmarkTable(page: number, categoryId: string | undefined, match?: { $regex: string; $options: string }): Promise<BookmarkTablePage> {
  const [records, counts] = await Promise.all([
    bookmarkCategoryDb.find({}, { projection: { _id: 1, name: 1 }, sort: recent }),
    categoryId || match ? getBookmarkCategoryCounts() : queryBookmarkCategoryCounts(),
  ]);
  const countsByCategory = new Map(counts.map(({ _id, count }) => [_id, count]));
  const categories = records.flatMap(({ _id, name }) => _id ? [{ _id, name, count: countsByCategory.get(_id) ?? 0 }] : []);
  const categoryIds = categories.map(({ _id }) => _id);
  if (!categoryIds.length || (categoryId && !categoryIds.includes(categoryId))) {
    return { categories, items: [], total: 0 };
  }

  const search = match ? { $or: [{ title: match }, { url: match }] } : {};

  if (categoryId) {
    const { items, pagination } = await bookmarkDb.paginate({ ...search, categoryId }, { page, limit: pageSize, sort: recent, projection });
    return { categories, items, total: pagination.total };
  }

  const visibleCounts = match
    ? new Map((await queryBookmarkCategoryCounts({ ...search, categoryId: { $in: categoryIds } })).map(({ _id, count }) => [_id, count]))
    : countsByCategory;
  const offset = (page - 1) * pageSize;
  const pageCategoryIds: string[] = [];
  let total = 0;
  let skip = 0;
  for (const id of categoryIds) {
    const count = visibleCounts.get(id) ?? 0;
    if (count > 0 && total < offset + pageSize && total + count > offset) {
      if (!pageCategoryIds.length) skip = offset - total;
      pageCategoryIds.push(id);
    }
    total += count;
  }

  if (pageCategoryIds.length === 0) return { categories, items: [], total };

  // A page inside one category can use a regular sorted find.
  if (pageCategoryIds.length === 1) {
    const items = await bookmarkDb.find({ ...search, categoryId: pageCategoryIds[0] }, { skip, limit: pageSize, sort: recent, projection });
    return { categories, items, total };
  }

  // Only sort the categories that overlap this page, in the existing category order.
  const collection = await bookmarkDb.getRawCollection();
  const items = await collection.aggregate<IBookmark>([
    { $match: { ...search, categoryId: { $in: pageCategoryIds } } },
    { $project: { ...projection, createdAt: 1 } },
    { $set: { categoryOrder: { $indexOfArray: [pageCategoryIds, '$categoryId'] } } },
    { $sort: { categoryOrder: 1, ...recent } },
    { $skip: skip },
    { $limit: pageSize },
    { $project: { ...projection, _id: { $toString: '$_id' } } },
  ], { allowDiskUse: true }).toArray();

  return { categories, items, total };
}
