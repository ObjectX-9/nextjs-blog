import { getCollectionCategoryName } from "@/app/articles/components/collection-category-name";
import type { ArticleCategoryOption } from "@/app/model/article";

export type NoteTopic = { id: string; name: string; sourceName: string };

export function getNoteArticleCategories(
  categories: ArticleCategoryOption[],
  { categoryPrefix, topics }: { categoryPrefix: string; topics: NoteTopic[] },
) {
  const remote = categories.flatMap((category) => {
    const name = getCollectionCategoryName(category.name, categoryPrefix);
    return category._id && name ? [{ ...category, _id: category._id, name, articleCategoryId: category._id }] : [];
  });
  const topicCategories = topics.map((topic) => {
    const match = remote.find(({ name }) => name === topic.sourceName);
    return { ...match, _id: match?._id ?? topic.id, name: topic.name, topicId: topic.id };
  });
  const merged = new Set(topicCategories.map(({ articleCategoryId }) => articleCategoryId));
  return [...topicCategories, ...remote.filter(({ _id }) => !merged.has(_id)).map((category) => ({
    ...category,
    topicId: undefined,
  }))];
}
