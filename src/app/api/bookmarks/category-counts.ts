import { revalidateTag, unstable_cache } from "next/cache";
import { bookmarkDb } from "@/utils/db-instances";

const bookmarkCountsTag = "bookmark-category-counts";

export const getBookmarkCategoryCounts = unstable_cache(async () => {
    const counts = await bookmarkDb.aggregate<{ _id: unknown; count: number }>([
        { $group: { _id: "$categoryId", count: { $sum: 1 } } },
    ]);
    return counts.flatMap(({ _id, count }) => typeof _id === "string" ? [{ _id, count }] : []);
}, [bookmarkCountsTag], { revalidate: 30, tags: [bookmarkCountsTag] });

export function invalidateBookmarkCategoryCounts() {
    revalidateTag(bookmarkCountsTag);
}
