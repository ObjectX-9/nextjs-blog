import { revalidateTag, unstable_cache } from "next/cache";
import { articleCategoryDb } from "@/utils/db-instances";

const exerciseLabel = /^\s*(?:LeetCode|力扣|算法题|算法题解|算法练习|算法习题|算法刷题|刷题|代码随想录|剑指\s*Offer)\s*$/i;
const exerciseCategoriesTag = "article-exercise-category-ids";

export const getAlgorithmExerciseCategoryIds = unstable_cache(
  async () => {
    const exerciseCategories = await articleCategoryDb.find(
      { name: exerciseLabel },
      { projection: { _id: 1 } },
    );

    return exerciseCategories.flatMap(({ _id }) => _id ? [_id] : []).sort();
  },
  [exerciseCategoriesTag],
  { revalidate: 30, tags: [exerciseCategoriesTag] },
);

export function invalidateAlgorithmExerciseCategoryIds() {
  revalidateTag(exerciseCategoriesTag);
}

export function excludeAlgorithmExercises(categoryIds: string[]) {
  return {
    $nor: [
      { categoryId: { $in: categoryIds } },
      { category: exerciseLabel },
      { tags: exerciseLabel },
    ],
  };
}

export async function getNonAlgorithmExerciseFilter() {
  return excludeAlgorithmExercises(await getAlgorithmExerciseCategoryIds());
}
