import {
  successResponse,
  withErrorHandler,
} from "@/app/api/data";
import { ARTICLE_CATEGORY_LIMIT, ArticleStatus } from "@/app/model/article";
import type { ArticleCountByCategory, ArticleOverview } from "@/app/model/article";
import { createDbHelper } from "@/utils/db-helpers";
import { articleDb } from "@/utils/db-instances";
import { verifyAdmin } from "@/utils/auth";
import { excludeAlgorithmExercises, getAlgorithmExerciseCategoryIds } from "../../algorithm-exercise-filter";
import { getPublishedCategoryCounts } from "../../category-counts";
import { ARTICLE_CATEGORY_SORT, ARTICLE_LIST_PROJECTION } from "../../list-options";

const articleCategoryDb = createDbHelper<ArticleCountByCategory>("articleCategories");

// 获取分类文章统计
export const GET = withErrorHandler<[Request], ArticleCountByCategory[] | ArticleOverview>(async (request) => {
  const params = new URL(request.url).searchParams;
  const includeArticles = params.get('view') === 'overview';
  const requestedCategoryId = params.get('category');

  // 分类信息和文章计数分别查询，由文章集合一次性按分类分组。
  const pipeline = [
    {
      $project: {
        categoryId: { $toString: "$_id" },
        categoryName: "$name",
        order: { $ifNull: ["$order", 0] },
        status: { $ifNull: ["$status", "in_progress"] },
        createdAt: { $ifNull: ["$createdAt", ""] },
        updatedAt: { $ifNull: ["$updatedAt", ""] },
        description: { $ifNull: ["$description", ""] },
        isTop: { $ifNull: ["$isTop", false] },
        isAdminOnly: { $ifNull: ["$isAdminOnly", false] }
      }
    },
    {
      $sort: { isTop: -1, order: 1, categoryName: 1 }
    }
  ];

  const categoriesRequest = verifyAdmin().then((isAdmin) =>
    articleCategoryDb.aggregate<Omit<ArticleCountByCategory, 'count'>>(
      isAdmin ? pipeline : [{ $match: { isAdminOnly: { $ne: true } } }, ...pipeline],
    ),
  );
  const exerciseCategoryIdsRequest = getAlgorithmExerciseCategoryIds();
  const [categories, counts, articles] = await Promise.all([
    categoriesRequest,
    exerciseCategoryIdsRequest.then(getPublishedCategoryCounts),
    includeArticles ? Promise.all([categoriesRequest, exerciseCategoryIdsRequest]).then(([visibleCategories, exerciseIds]) => {
      const category = visibleCategories.find(({ categoryId }) => categoryId === requestedCategoryId) ?? visibleCategories[0];
      if (!category) return [];

      return articleDb.find({
        ...excludeAlgorithmExercises(exerciseIds),
        status: ArticleStatus.PUBLISHED,
        categoryId: category.categoryId,
      }, {
        projection: ARTICLE_LIST_PROJECTION,
        sort: ARTICLE_CATEGORY_SORT,
        limit: ARTICLE_CATEGORY_LIMIT,
      }).catch(() => null);
    }) : null,
  ]);
  const countsByCategory = new Map(counts.map(({ _id, count }) => [_id, count]));
  const stats = categories.map(category => ({
    ...category,
    count: countsByCategory.get(category.categoryId) ?? 0,
  }));

  return successResponse(includeArticles ? { categories: stats, articles } : stats, '获取分类统计成功');
}); 
