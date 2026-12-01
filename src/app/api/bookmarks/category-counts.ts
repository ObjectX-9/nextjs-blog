import { revalidateTag, unstable_cache } from "next/cache";
import type { Document, Filter } from "mongodb";
import { bookmarkDb } from "@/utils/db-instances";

const bookmarkCountsTag = "bookmark-category-counts";

export async function queryBookmarkCategoryCounts(filter?: Filter<Document>) {
    const counts = await bookmarkDb.aggregate<{ _id: unknown; count: number }>([
        ...(filter ? [{ $match: filter }] : []),
        { $group: { _id: "$categoryId", count: { $sum: 1 } } },
    ]);
    return counts.flatMap(({ _id, count }) => typeof _id === "string" ? [{ _id, count }] : []);
}

export const getBookmarkCategoryCounts = unstable_cache(
    () => queryBookmarkCategoryCounts(),
    [bookmarkCountsTag],
    { revalidate: 30, tags: [bookmarkCountsTag] },
);

export function invalidateBookmarkCategoryCounts() {
    revalidateTag(bookmarkCountsTag);
}
