import { Fragment, useLayoutEffect, useRef } from 'react';
import type { BrowserArticle, BrowserCategory } from './ArticleBrowser';
import { ArticleSkeleton } from './Skeletons';
import Link from 'next/link';
import { RssIcon } from '@/components/icons/RssIcon';
import LikeButton from '@/components/HomePage/LikeButton';
import ViewCounter from '@/components/HomePage/ViewCounter';

interface MobileViewProps {
  notesTitle?: string;
  title?: string;
  currentView: 'categories' | 'articles';
  categories: BrowserCategory[];
  selectedCategory: string | null;
  loading: boolean;
  loadError?: string;
  categoryError?: string;
  filteredArticles: BrowserArticle[];
  handleCategorySelect: (categoryId: string) => void;
  handleBack: () => void;
  handleArticleClick: (article: BrowserArticle) => void;
}

export const MobileView = (props: MobileViewProps) => {
  const {
    currentView,
    categories,
    selectedCategory,
    loading,
    loadError,
    categoryError,
    filteredArticles,
    handleCategorySelect,
    handleBack,
    handleArticleClick,
    notesTitle,
    title,
  } = props;
  const categoryPanelRef = useRef<HTMLDivElement>(null);
  const articlePanelRef = useRef<HTMLDivElement>(null);
  const previousView = useRef(currentView);

  useLayoutEffect(() => {
    const categoryPanel = categoryPanelRef.current;
    const articlePanel = articlePanelRef.current;
    if (categoryPanel) categoryPanel.inert = currentView !== 'categories';
    if (articlePanel) articlePanel.inert = currentView !== 'articles';

    if (previousView.current !== currentView) {
      const panel = currentView === 'categories' ? categoryPanel : articlePanel;
      const selected = currentView === 'categories'
        ? panel?.querySelector<HTMLElement>('button[aria-pressed="true"]') : null;
      (selected ?? panel?.querySelector<HTMLElement>('button, a[href]'))?.focus({ preventScroll: true });
      previousView.current = currentView;
    }
  }, [currentView]);

  const activeCategory = categories.find(({ categoryId }) => categoryId === selectedCategory);
  return (
    <div className="w-full">
      <div
        ref={categoryPanelRef}
        aria-hidden={currentView !== 'categories'}
        className={`fixed inset-0 bg-white transition-[transform,visibility] duration-300 motion-reduce:transition-none z-30 ${currentView === 'categories' ? 'visible translate-x-0' : 'invisible -translate-x-full'}`}
      >
        <div className="flex flex-col h-full">
          <div className="p-4 border-b bg-white sticky top-0 z-10">
            <div className="flex justify-between items-center gap-3">
              <h2 className="min-w-0 flex-1 text-lg font-bold [overflow-wrap:anywhere]">{title ?? '技术文档分类'}</h2>
              {!title && <Link
                href="/api/rss?type=articles"
                prefetch={false}
                target="_blank"
                aria-label="订阅全部文章"
                className="grid size-11 shrink-0 place-items-center text-orange-500 hover:bg-orange-50 rounded-lg transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gray-500 motion-reduce:transition-none"
                title="订阅全部文章"
              >
                <RssIcon className="w-4 h-4" isSelected={false} />
              </Link>}
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-24 custom-scrollbar-thin">
            <div className="pt-2">
              {categoryError && <p role="alert" className="m-4 rounded-lg border border-gray-200 p-4 text-sm text-gray-600">{categoryError}</p>}
              {!categoryError && categories.length === 0 && <p role="status" className="py-8 text-center text-sm text-gray-500">暂无分类</p>}
              {categories.map((category, index) => (
                <div
                  key={category.categoryId}
                  className={`relative bg-white hover:bg-gray-50 active:bg-gray-100 transition-colors duration-150 ${index === 0 ? 'mt-1' : ''
                    } border-b border-gray-100 last:border-b-0`}
                >
                  <button
                    type="button"
                    aria-pressed={selectedCategory === category.categoryId}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      handleCategorySelect(category.categoryId!);
                    }}
                    className="w-full text-left p-4 pr-16 block touch-manipulation relative z-10 [overflow-wrap:anywhere] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gray-500"
                    style={{
                      WebkitTapHighlightColor: 'transparent',
                      minHeight: '80px'
                    }}
                  >
                    <div className="flex flex-col space-y-2">
                      <span className="text-base font-medium text-gray-900 leading-5">
                        {category.categoryName}
                      </span>
                      {category.description && (
                        <span className="text-sm text-gray-500 line-clamp-2">
                          {category.description}
                        </span>
                      )}
                      <div className="flex items-center space-x-2 text-xs text-gray-400">
                        <span>{category.count} 篇文章</span>
                        {category.isTop && (
                          <span className="px-1.5 py-0.5 bg-orange-100 text-orange-600 rounded text-xs">
                            置顶
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                  {category.sourceId && <div className="absolute right-4 top-1/2 transform -translate-y-1/2 z-20">
                    <Link
                      href={`/api/rss?type=articles&categoryId=${category.sourceId}`}
                      prefetch={false}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`订阅 ${category.categoryName} 分类`}
                      className="inline-flex size-11 items-center justify-center text-orange-500 hover:bg-orange-50 rounded-lg transition-colors touch-manipulation focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gray-500 motion-reduce:transition-none"
                      title={`订阅 ${category.categoryName} 分类`}
                      style={{ WebkitTapHighlightColor: 'transparent' }}
                    >
                      <RssIcon className="w-3.5 h-3.5" isSelected={false} />
                    </Link>
                  </div>}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div
        ref={articlePanelRef}
        aria-hidden={currentView !== 'articles'}
        className={`fixed inset-0 bg-white transition-[transform,visibility] duration-300 motion-reduce:transition-none z-40 ${currentView === 'articles' ? 'visible translate-x-0' : 'invisible translate-x-full'}`}
      >
        <div className="flex flex-col h-full">
          <button
            onClick={handleBack}
            aria-label="返回分类"
            className="absolute top-4 left-4 z-50 p-3 bg-white rounded-xl shadow-lg border border-gray-200 touch-manipulation hover:bg-gray-50 active:bg-gray-100 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500 motion-reduce:transition-none"
            style={{ WebkitTapHighlightColor: 'transparent' }}
          >
            <svg
              className="w-5 h-5 text-gray-700"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 19l-7-7 7-7"
              />
            </svg>
          </button>

          <div className="p-4 pt-16 border-b bg-white">
            <div className="flex justify-between items-center gap-3">
              <h2 className="min-w-0 flex-1 text-lg font-bold text-gray-900 [overflow-wrap:anywhere]">
                {activeCategory?.categoryName || '所有文章'}
              </h2>
              {activeCategory?.sourceId && (
                <Link
                  href={`/api/rss?type=articles&categoryId=${activeCategory.sourceId}`}
                  prefetch={false}
                  target="_blank"
                  aria-label="订阅当前分类"
                  className="grid size-11 shrink-0 place-items-center text-orange-500 hover:bg-orange-50 rounded-lg transition-colors touch-manipulation focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gray-500 motion-reduce:transition-none"
                  title="订阅当前分类"
                  style={{ WebkitTapHighlightColor: 'transparent' }}
                >
                  <RssIcon className="w-4 h-4" isSelected={false} />
                </Link>
              )}
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-24 custom-scrollbar-thin">
            <div className="divide-y divide-gray-100">
              {loadError && <p role="alert" className="m-4 rounded-lg border border-gray-200 p-4 text-sm text-gray-600">{loadError}</p>}
              {loading && (
                <div className="p-4">
                  <ArticleSkeleton />
                </div>
              )}
              {filteredArticles.map((article) => (
                <Fragment key={article._id}>
                  {notesTitle && 'href' in article && article._id === activeCategory?.notes?.[0]?._id && (
                    <h3 className="px-4 py-3 text-sm font-medium text-gray-600">{notesTitle}</h3>
                  )}
                  <div
                    className="relative w-full text-left p-4 bg-white hover:bg-gray-50 active:bg-gray-100 transition-colors duration-150 touch-manipulation motion-reduce:transition-none"
                    style={{ WebkitTapHighlightColor: 'transparent' }}
                  >
                    <button
                      type="button"
                      aria-label={article.title}
                      onClick={() => handleArticleClick(article)}
                      className="absolute inset-0 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gray-500"
                    />
                    <div className="pointer-events-none flex flex-col space-y-2">
                      <h3 className="font-medium text-gray-900 leading-5 line-clamp-2">
                        {article.title}
                      </h3>
                      {article.summary && (
                        <p className="text-sm text-gray-600 line-clamp-2">
                          {article.summary}
                        </p>
                      )}
                      {!('href' in article) && (
                        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                          <span className="shrink-0 text-xs text-gray-500 tabular-nums">
                            {new Date(article.createdAt).toLocaleDateString('zh-CN', {
                              year: 'numeric',
                              month: 'numeric',
                              day: 'numeric'
                            })}
                          </span>
                          <div className="flex shrink-0 items-center gap-3 text-xs text-gray-500 tabular-nums">
                            <div className="pointer-events-auto relative z-10 flex min-w-8 items-center justify-center">
                              <LikeButton articleId={article._id?.toString() || ""} initialLikes={article.likes || 0} />
                            </div>
                            <div className="flex min-w-8 items-center justify-center">
                              <ViewCounter initialViews={article.views || 0} />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </Fragment>
              ))}
              {!loading && !loadError && !filteredArticles.length && (
                <div className="flex flex-col items-center justify-center h-64 text-gray-500">
                  <svg className="w-12 h-12 mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  <p className="text-sm">暂无文章</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
