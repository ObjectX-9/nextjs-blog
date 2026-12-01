import type { Collection } from 'mongodb';
import { revalidateTag, unstable_cache } from 'next/cache';
import { fitnessRecordDb, timelineDb, travelRecordDb } from '@/utils/db-instances';

function createRecordCount(tag: string, getCollection: () => Promise<Collection>) {
  const read = unstable_cache(async () => {
    const collection = await getCollection();
    return collection.countDocuments({}, { hint: '_id_' });
  }, [tag], { revalidate: 20, tags: [tag] });

  return { read, invalidate: () => revalidateTag(tag) };
}

export const fitnessAdminCount = createRecordCount('admin-fitness-count', fitnessRecordDb.getRawCollection);
export const travelAdminCount = createRecordCount('admin-travel-count', travelRecordDb.getRawCollection);
export const timelineAdminCount = createRecordCount('admin-timeline-count', timelineDb.getRawCollection);
