import { revalidateTag, unstable_cache } from "next/cache";
import { ArticleStatus } from "@/app/model/article";
import { articleDb } from "@/utils/db-instances";
import { excludeAlgorithmExercises } from "./algorithm-exercise-filter";

const categoryCountsTag = "published-article-category-counts";

export const getPublishedCategoryCounts = unstable_cache(
    async (exerciseCategoryIds: string[]) => {
        const counts = await articleDb.aggregate<{ _id: unknown; count: number }>([
            { $match: { status: ArticleStatus.PUBLISHED, ...excludeAlgorithmExercises(exerciseCategoryIds) } },
            { $group: { _id: "$categoryId", count: { $sum: 1 } } },
        ]);
        return counts.flatMap(({ _id, count }) => typeof _id === "string" ? [{ _id, count }] : []);
    },
    [categoryCountsTag],
    { revalidate: 30, tags: [categoryCountsTag] },
);

export function invalidatePublishedCategoryCounts() {
    revalidateTag(categoryCountsTag);
}
