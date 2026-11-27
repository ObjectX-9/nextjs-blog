import { revalidateTag, unstable_cache } from "next/cache";
import { getDb } from "@/lib/mongodb";

const demoCountsTag = "demo-category-counts";

export const getDemoCategoryCounts = unstable_cache(async () => {
  const db = await getDb();
  return db.collection("demos").aggregate<{ _id: string | null; count: number }>([
    { $group: { _id: { $toString: "$categoryId" }, count: { $sum: 1 } } },
  ]).toArray();
}, [demoCountsTag], { revalidate: 15, tags: [demoCountsTag] });

export function invalidateDemoCategoryCounts() {
  revalidateTag(demoCountsTag);
}
