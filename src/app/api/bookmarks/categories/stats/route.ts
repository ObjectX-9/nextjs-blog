import {
    successResponse,
    withErrorHandler,
} from "@/app/api/data";
import type { BookmarkCountByCategory, BookmarkOverview } from "@/app/model/bookmark";
import { bookmarkCategoryDb, bookmarkDb } from "@/utils/db-instances";
import { getBookmarkCategoryCounts } from "../../category-counts";

// 获取收藏夹分类统计
export const GET = withErrorHandler<[Request], BookmarkCountByCategory[] | BookmarkOverview>(async (request) => {
    const params = new URL(request.url).searchParams;
    const sortByRecent = params.get('sort') === 'recent';
    const includeBookmarks = params.get('view') === 'overview';
    const categoriesRequest = bookmarkCategoryDb.aggregate<Omit<BookmarkCountByCategory, 'count'>>([
            ...(sortByRecent ? [{ $sort: { createdAt: -1 } }] : []),
            {
                $project: {
                    categoryId: { $toString: "$_id" },
                    categoryName: "$name",
                    createdAt: { $ifNull: ["$createdAt", ""] },
                    updatedAt: { $ifNull: ["$updatedAt", ""] },
                },
            },
            ...(!sortByRecent ? [{ $sort: { categoryName: 1 } }] : []),
    ]);
    const [categories, counts, bookmarks] = await Promise.all([
        categoriesRequest,
        getBookmarkCategoryCounts(),
        includeBookmarks ? categoriesRequest.then(([first]) => first
            ? bookmarkDb.find({ categoryId: first.categoryId }, { sort: { createdAt: -1 } }).catch(() => null)
            : []) : null,
    ]);
    const countsByCategory = new Map(counts.map(({ _id, count }) => [_id, count]));
    const stats = categories.map((category) => ({
        ...category,
        count: countsByCategory.get(category.categoryId) ?? 0,
    }));

    return successResponse(includeBookmarks ? { categories: stats, bookmarks } : stats, '获取收藏夹分类统计成功');
}); 
