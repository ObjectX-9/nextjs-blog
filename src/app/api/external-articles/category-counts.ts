import { revalidateTag, unstable_cache } from "next/cache";
import { createDbHelper } from "@/utils/db-helpers";

const externalArticleCountsTag = "external-article-category-counts";
const externalArticleDb = createDbHelper("externalArticles");

export const getExternalArticleCategoryCounts = unstable_cache(async () => {
    const counts = await externalArticleDb.aggregate<{ _id: unknown; count: number }>([
        { $group: { _id: "$categoryId", count: { $sum: 1 } } },
    ]);
    return counts.flatMap(({ _id, count }) => typeof _id === "string" ? [{ _id, count }] : []);
}, [externalArticleCountsTag], { revalidate: 30, tags: [externalArticleCountsTag] });

export const getExternalArticleTotal = unstable_cache(async () => {
    const collection = await externalArticleDb.getRawCollection();
    return collection.countDocuments({}, { hint: '_id_' });
}, ['external-article-admin-total'], { revalidate: 20, tags: [externalArticleCountsTag] });

export function invalidateExternalArticleCategoryCounts() {
    revalidateTag(externalArticleCountsTag);
}
