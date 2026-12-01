import type { Document, Filter } from 'mongodb';
import { articleDb } from '@/utils/db-instances';

const countTtl = 20_000;
const countLimit = 24;
const tableCounts = new Map<string, { request: Promise<number>; expiresAt: number }>();

export function getArticleTableCount(filter: Filter<Document>): Promise<number> {
  const key = JSON.stringify(filter);
  const cached = tableCounts.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    tableCounts.delete(key);
    tableCounts.set(key, cached);
    return cached.request;
  }
  tableCounts.delete(key);

  const oldest = tableCounts.keys().next().value;
  if (tableCounts.size >= countLimit && oldest !== undefined) tableCounts.delete(oldest);

  const entry = {
    expiresAt: Infinity,
    request: articleDb.getRawCollection().then(collection =>
      key === '{}' ? collection.countDocuments({}, { hint: '_id_' }) : collection.countDocuments(filter),
    ).then(total => {
      entry.expiresAt = Date.now() + countTtl;
      return total;
    }).catch(error => {
      if (tableCounts.get(key) === entry) tableCounts.delete(key);
      throw error;
    }),
  };
  tableCounts.set(key, entry);
  return entry.request;
}

export function invalidateArticleTableCounts() {
  tableCounts.clear();
}
