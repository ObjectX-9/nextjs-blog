'use client';

import { useState, useEffect, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { ARTICLE_CATEGORY_LIMIT } from '@/app/model/article';
import type { ArticleCountByCategory, ArticleListItem } from '@/app/model/article';
import { ArticleSkeleton, ArticleSkeletonDesktop, CategorySkeleton } from './Skeletons';
import { MobileView } from './MobileView';
import { DesktopView } from './DesktopView';
import { articlesService } from '@/app/business/articles';
import { useDeviceDetection } from '@/hooks/useDeviceDetection';

const MOBILE_BREAKPOINT = 768;
const MOBILE_QUERY = `(max-width: ${MOBILE_BREAKPOINT - 0.02}px)`;

export type BrowserCategory = Pick<ArticleCountByCategory, 'categoryId' | 'categoryName' | 'description' | 'count' | 'isTop'> & {
  status?: string;
  sourceId?: string;
  supplement?: ReactNode;
};

interface ArticleCollection {
  title: string;
  categoryPrefix: string;
  topics: { id: string; name: string; description: string; count: number; content: ReactNode }[];
}

function getCollectionCategories(categories: BrowserCategory[], collection: ArticleCollection): BrowserCategory[] {
  const prefix = collection.categoryPrefix.toLowerCase();
  const remote = categories.flatMap((category) => {
    const [group, ...parts] = category.categoryName.trim().split(/\s*[/／]\s*/);
    if (group.toLowerCase() !== prefix) return [];
    const name = parts.join(' / ');
    return [{ ...category, categoryName: name || `${collection.categoryPrefix} 通用` }];
  });
  const topics = collection.topics.map((topic) => {
    const matching = remote.find(({ categoryName }) => categoryName === topic.name);
    return {
      ...matching,
      categoryId: topic.id,
      categoryName: topic.name,
      description: matching?.description || topic.description,
      count: topic.count + (matching?.count ?? 0),
      isTop: matching?.isTop ?? false,
      supplement: topic.content,
    };
  });
  const mergedSources = new Set(topics.map(({ sourceId }) => sourceId));
  return [...topics, ...remote.filter(({ sourceId }) => !mergedSources.has(sourceId))];
}

export default function ArticleBrowser({ collection }: { collection?: ArticleCollection }) {
  const router = useRouter();
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const isMobileView = useDeviceDetection(MOBILE_BREAKPOINT);
  const [currentView, setCurrentView] = useState<'categories' | 'articles'>('categories');
  const [categories, setCategories] = useState<BrowserCategory[]>([]);
  const [cacheArticles, setCacheArticles] = useState<Record<string, ArticleListItem[]>>({});
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [failedCategory, setFailedCategory] = useState<string | null>(null);
  const showArticles = !isMobileView || currentView === 'articles';
  const activeCategory = categories.find(({ categoryId }) => categoryId === selectedCategory);
  const sourceId = activeCategory?.sourceId;
  const curSelectArticles = sourceId ? cacheArticles[sourceId] : undefined;
  const loading = Boolean(sourceId && curSelectArticles === undefined && sourceId !== failedCategory);

  useEffect(() => {
    if (isMobileView) setCurrentView('categories');
  }, [isMobileView]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    queueMicrotask(() => {
      if (signal.aborted) return;
      const requestedCategoryId = new URLSearchParams(window.location.search).get('category') ?? undefined;
      const startsOnMobile = window.matchMedia(MOBILE_QUERY).matches;
      const initialData = collection || (startsOnMobile && !requestedCategoryId)
        ? articlesService.getArticleCountByCategory(signal).then(categories => ({ categories, articles: null }))
        : articlesService.getArticleOverview(signal, requestedCategoryId);

      initialData
        .catch((error) => {
          if (!signal.aborted) console.error('加载文章分类失败:', error);
          return { categories: [], articles: null };
        })
        .then(({ categories: items, articles }) => {
          if (signal.aborted) return;
          const remote = items.map((item) => ({ ...item, sourceId: item.categoryId }));
          const available = collection ? getCollectionCategories(remote, collection) : remote;
          const linked = requestedCategoryId && available.find(({ categoryId, sourceId }) => categoryId === requestedCategoryId || sourceId === requestedCategoryId);
          const initial = linked || available[0];
          const initialSourceId = initial?.sourceId;
          setCategories(available);
          if (initialSourceId && articles) {
            setCacheArticles((previous) => ({ ...previous, [initialSourceId]: articles }));
          }
          setSelectedCategory((previous) => previous ?? initial?.categoryId ?? null);
          if (linked && window.matchMedia(MOBILE_QUERY).matches) setCurrentView('articles');
        })
        .finally(() => {
          if (!signal.aborted) setCategoriesLoading(false);
        });
    });

    return () => controller.abort();
  }, [collection]);

  useEffect(() => {
    if (!showArticles || !sourceId || curSelectArticles !== undefined) return;

    const controller = new AbortController();
    articlesService.getPublishedArticleList({ categoryId: sourceId, limit: ARTICLE_CATEGORY_LIMIT, sortBy: 'order' }, controller.signal)
      .then(({ items }) => {
        if (!controller.signal.aborted) setCacheArticles((previous) => ({ ...previous, [sourceId]: items }));
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        console.error('加载文章失败:', error);
        setFailedCategory(sourceId);
      });

    return () => controller.abort();
  }, [showArticles, sourceId, curSelectArticles]);

  const handleCategorySelect = (categoryId: string) => {
    if (selectedCategory === categoryId && !isMobileView) return;

    setFailedCategory(null);
    setSelectedCategory(categoryId);
    if (isMobileView) setCurrentView('articles');
    const url = new URL(window.location.href);
    url.searchParams.set('category', categoryId);
    window.history.replaceState(window.history.state, '', url.toString());
  };

  const handleArticleClick = (article: ArticleListItem) => {
    router.push(`/articles/${article._id}`);
  };

  const handleBack = () => {
    if (currentView === 'articles') {
      setCurrentView('categories');
      const url = new URL(window.location.href);
      url.searchParams.delete('category');
      window.history.replaceState(window.history.state, '', url.toString());
    }
  };

  if (categoriesLoading) {
    return (
      <div className="w-full">
        <div className="md:hidden w-full">
          <div
            className={`fixed inset-0 bg-white transition-transform duration-300 ${currentView === 'categories' ? 'translate-x-0' : '-translate-x-full'}`}
          >
            <CategorySkeleton />
          </div>
          <div className="fixed inset-0 bg-white">
            <div className="p-4">
              <ArticleSkeleton />
            </div>
          </div>
        </div>

        <div className="hidden md:flex w-full">
          <div className="w-[20vw] min-h-screen border-r bg-white">
            <CategorySkeleton />
          </div>
          <div className="flex-1 pl-8 bg-white">
            <div className="p-4">
              <div className="h-7 bg-gray-200 rounded w-1/4 mb-6"></div>
              <ArticleSkeletonDesktop />
            </div>
          </div>
        </div>
      </div>
    );
  }

  const renderMobileView = () => (
    <MobileView
      currentView={currentView}
      categories={categories}
      selectedCategory={selectedCategory}
      loading={loading}
      filteredArticles={curSelectArticles ?? []}
      handleCategorySelect={handleCategorySelect}
      handleBack={handleBack}
      handleArticleClick={handleArticleClick}
      supplement={activeCategory?.supplement}
      title={collection?.title}
    />
  );

  const renderDesktopView = () => (
    <DesktopView
      categories={categories}
      selectedCategory={selectedCategory}
      loading={loading}
      filteredArticles={curSelectArticles ?? []}
      handleCategorySelect={handleCategorySelect}
      handleArticleClick={handleArticleClick}
      supplement={activeCategory?.supplement}
      title={collection?.title}
    />
  );

  return (
    <div className="w-full">
      {isMobileView ? renderMobileView() : renderDesktopView()}
    </div>
  );
}
