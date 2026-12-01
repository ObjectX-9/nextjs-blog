import { useEffect, useState } from 'react';
import { articlesService } from '@/app/business/articles';
import type { ArticleCategoryOption } from '@/app/model/article';

export function useArticleCategoryOptions(enabled: boolean) {
  const [options, setOptions] = useState<ArticleCategoryOption[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!enabled || options) return;
    const controller = new AbortController();
    setLoadError(false);
    articlesService.getCategoryOptions(controller.signal).then(categories => {
      if (!controller.signal.aborted) setOptions(categories);
    }).catch(() => {
      if (!controller.signal.aborted) setLoadError(true);
    });
    return () => controller.abort();
  }, [enabled, options, revision]);

  return {
    categories: options ?? [],
    loadingCategories: enabled && !options && !loadError,
    categoriesError: loadError,
    retryCategories: () => setRevision(value => value + 1),
  };
}
