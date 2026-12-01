import { useCallback, useEffect, useRef, useState } from 'react';
import { defaultAdminPageSize } from '@/app/admin/first-page-data';

type LoadPage<T> = (page: number, limit: number, signal: AbortSignal) => Promise<{
  items: T[];
  total: number;
}>;

const pageCacheDuration = 20_000;
const pageCacheLimit = 6;

export function useAdminPagination<T>(loadPage: LoadPage<T>, pageSize = defaultAdminPageSize) {
  const [items, setItems] = useState<T[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [revision, setRevision] = useState(0);
  const activeRequest = useRef<AbortController | null>(null);
  const cache = useRef(new Map<number, { items: T[]; total: number; expiresAt: number }>());
  const cacheScope = useRef({ loadPage, pageSize, revision });

  useEffect(() => {
    const pages = cache.current;
    const scope = cacheScope.current;
    if (scope.loadPage !== loadPage || scope.pageSize !== pageSize || scope.revision !== revision) {
      pages.clear();
      cacheScope.current = { loadPage, pageSize, revision };
    }

    setError(null);
    const cached = pages.get(page);
    if (cached && cached.expiresAt > Date.now()) {
      pages.delete(page);
      pages.set(page, cached);
      setItems(cached.items);
      setTotal(cached.total);
      setLoading(false);
      return;
    }
    pages.delete(page);

    const controller = new AbortController();
    activeRequest.current = controller;
    setLoading(true);

    const fetchPage = async () => {
      if (controller.signal.aborted) return;
      try {
        const result = await loadPage(page, pageSize, controller.signal);
        if (controller.signal.aborted) return;
        const lastPage = Math.max(1, Math.ceil(result.total / pageSize));
        if (page > lastPage) {
          pages.clear();
          setPage(lastPage);
          return;
        }
        const oldest = pages.keys().next().value;
        if (pages.size >= pageCacheLimit && oldest !== undefined) pages.delete(oldest);
        pages.set(page, { ...result, expiresAt: Date.now() + pageCacheDuration });
        setItems(result.items);
        setTotal(result.total);
      } catch (error) {
        if (!controller.signal.aborted) setError(error);
      } finally {
        if (activeRequest.current === controller) activeRequest.current = null;
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    queueMicrotask(() => void fetchPage());

    return () => {
      controller.abort();
      if (activeRequest.current === controller) activeRequest.current = null;
    };
  }, [loadPage, page, pageSize, revision]);

  const refresh = useCallback((resetPage = false) => {
    activeRequest.current?.abort();
    cache.current.clear();
    if (resetPage) setPage(1);
    setRevision(current => current + 1);
  }, []);

  return { items, page, pageSize, total, loading, error, setPage, refresh };
}
