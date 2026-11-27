import { useEffect, useState } from 'react';

type LoadPage<T> = (page: number, limit: number, signal: AbortSignal) => Promise<{
  items: T[];
  total: number;
}>;

export function useAdminPagination<T>(loadPage: LoadPage<T>, pageSize = 12) {
  const [items, setItems] = useState<T[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    loadPage(page, pageSize, controller.signal)
      .then(result => {
        if (controller.signal.aborted) return;
        const lastPage = Math.max(1, Math.ceil(result.total / pageSize));
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }
        setItems(result.items);
        setTotal(result.total);
      })
      .catch(error => {
        if (!controller.signal.aborted) setError(error);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [loadPage, page, pageSize, revision]);

  const refresh = (resetPage = false) => {
    if (resetPage) setPage(1);
    setRevision(current => current + 1);
  };

  return { items, page, pageSize, total, loading, error, setPage, refresh };
}
