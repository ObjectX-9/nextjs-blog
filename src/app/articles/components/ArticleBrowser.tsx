'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ARTICLE_CATEGORY_LIMIT } from '@/app/model/article';
import type { ArticleCountByCategory, ArticleListItem } from '@/app/model/article';
import { ArticleBrowserSkeleton } from './Skeletons';
import { MobileView } from './MobileView';
import { DesktopView } from './DesktopView';
import { getCollectionCategoryName } from './collection-category-name';
import { articlesService } from '@/app/business/articles';
import { useDeviceDetection } from '@/hooks/useDeviceDetection';

const MOBILE_BREAKPOINT = 768;
const MOBILE_QUERY = `(max-width: ${MOBILE_BREAKPOINT - 0.02}px)`;

export type BrowserCategory = Pick<ArticleCountByCategory, 'categoryId' | 'categoryName' | 'description' | 'count' | 'isTop'> & {
  status?: string;
  sourceId?: string;
  notes?: BrowserNote[];
};

type BrowserNote = Pick<ArticleListItem, 'title' | 'summary'> & { _id: string; href: string };
export type BrowserArticle = ArticleListItem | BrowserNote;

interface ArticleCollection {
  title: string;
  categoryPrefix: string;
  notesTitle?: string;
  topics?: { id: string; name: string; sourceName?: string; description: string; notes: BrowserNote[] }[];
}

function getCollectionCategories(categories: BrowserCategory[], collection: ArticleCollection): BrowserCategory[] {
  const remote = categories.flatMap((category) => {
    const categoryName = getCollectionCategoryName(category.categoryName, collection.categoryPrefix);
    return categoryName ? [{ ...category, categoryName }] : [];
  });
  const topics = (collection.topics ?? []).map((topic) => {
    const matching = remote.find(({ categoryName }) => categoryName === (topic.sourceName ?? topic.name));
    return {
      ...matching,
      categoryId: topic.id,
      categoryName: topic.name,
      description: matching?.description || topic.description,
      count: topic.notes.length + (matching?.count ?? 0),
      isTop: matching?.isTop ?? false,
      notes: topic.notes,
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
  const [categoriesFailed, setCategoriesFailed] = useState(false);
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
      setCategoriesFailed(false);
      const requestedCategoryId = new URLSearchParams(window.location.search).get('category') ?? undefined;
      const startsOnMobile = window.matchMedia(MOBILE_QUERY).matches;
      const initialData = collection || (startsOnMobile && !requestedCategoryId)
        ? articlesService.getArticleCountByCategory(signal).then(categories => ({ categories, articles: null }))
        : articlesService.getArticleOverview(signal, requestedCategoryId);

      initialData
        .catch((error) => {
          if (!signal.aborted) {
            console.error('加载文章分类失败:', error);
            setCategoriesFailed(true);
          }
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

  const handleArticleClick = (article: BrowserArticle) => {
    router.push('href' in article ? article.href : `/articles/${article._id}`);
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
    return <ArticleBrowserSkeleton showArticlesOnMobile={currentView === 'articles'} />;
  }

  const filteredArticles = [...(curSelectArticles ?? []), ...(activeCategory?.notes ?? [])];
  const categoryError = categoriesFailed ? '分类暂时无法加载，请稍后刷新重试。' : undefined;
  const loadError = sourceId && sourceId === failedCategory
    ? '分类文章暂时无法加载，请稍后刷新重试。'
    : filteredArticles.length === 0 ? categoryError : undefined;

  const renderMobileView = () => (
    <MobileView
      currentView={currentView}
      categories={categories}
      selectedCategory={selectedCategory}
      loading={loading}
      loadError={loadError}
      categoryError={categoryError}
      filteredArticles={filteredArticles}
      handleCategorySelect={handleCategorySelect}
      handleBack={handleBack}
      handleArticleClick={handleArticleClick}
      notesTitle={collection?.notesTitle}
      title={collection?.title}
    />
  );

  const renderDesktopView = () => (
    <DesktopView
      categories={categories}
      selectedCategory={selectedCategory}
      loading={loading}
      loadError={loadError}
      categoryError={categoryError}
      filteredArticles={filteredArticles}
      handleCategorySelect={handleCategorySelect}
      handleArticleClick={handleArticleClick}
      notesTitle={collection?.notesTitle}
      title={collection?.title}
    />
  );

  return (
    <div className="w-full">
      {isMobileView ? renderMobileView() : renderDesktopView()}
    </div>
  );
}
