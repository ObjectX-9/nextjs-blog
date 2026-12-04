import { Fragment } from 'react';
import type { BrowserArticle, BrowserCategory } from './ArticleBrowser';
import { ArticleSkeletonDesktop } from './Skeletons';
import Link from 'next/link';
import { RssIcon } from '@/components/icons/RssIcon';
import LikeButton from '@/components/HomePage/LikeButton';
import ViewCounter from '@/components/HomePage/ViewCounter';

interface DesktopViewProps {
  notesTitle?: string;
  title?: string;
  /**
   * 分类列表
   */
  categories: BrowserCategory[];
  /**
   * 当前选中的分类
   */
  selectedCategory: string | null;
  /**
   * 是否加载中
   */
  loading: boolean;
  loadError?: string;
  categoryError?: string;
  /**
   * 当前选中的分类的文章列表
   */
  filteredArticles: BrowserArticle[];
  /**
   * 处理分类选择
   */
  handleCategorySelect: (categoryId: string) => void;
  /**
   * 处理文章点击
   */
  handleArticleClick: (article: BrowserArticle) => void;
}

export const DesktopView = (props: DesktopViewProps) => {
  const {
    categories,
    selectedCategory,
    loading,
    loadError,
    categoryError,
    filteredArticles,
    handleCategorySelect,
    handleArticleClick,
    notesTitle,
    title,
  } = props;
  const activeCategory = categories.find(({ categoryId }) => categoryId === selectedCategory);
  return (
    <div className="flex w-full">
      <div className="blog-article-index shrink-0 border-r bg-white">
        <div className="sticky top-0 h-dvh overflow-y-auto overscroll-contain custom-scrollbar-thin">
          <nav className="p-4">
            <div className="flex justify-between items-center gap-3 mb-4">
              <h2 className="min-w-0 flex-1 text-lg font-bold [overflow-wrap:anywhere]">{title ?? '技术文档'}</h2>
              {!title && <Link
                href="/api/rss?type=articles"
                prefetch={false}
                target="_blank"
                aria-label="订阅全部文章"
                className="grid size-6 shrink-0 place-items-center rounded-sm text-orange-500 hover:text-orange-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500"
                title="订阅全部文章"
              >
                <RssIcon className="w-4 h-4" isSelected={false} />
              </Link>}
            </div>
            {categoryError && <p role="alert" className="mb-4 rounded-lg border border-gray-200 p-3 text-sm text-gray-600">{categoryError}</p>}
            {!categoryError && categories.length === 0 && <p role="status" className="py-8 text-center text-sm text-gray-500">暂无分类</p>}
            {categories.map((category) => (
              <div key={category.categoryId} className="relative group mt-2">
              <button
                aria-pressed={selectedCategory === category.categoryId}
                onClick={() => handleCategorySelect(category.categoryId)}
                className={`w-full text-left pl-2 ${selectedCategory === category.categoryId && category.sourceId ? 'pr-9' : 'pr-2'} pt-[2px] pb-[2px] rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gray-500 ${selectedCategory === category.categoryId
                  ? "bg-black text-white"
                  : "hover:bg-gray-50"
                  }`}
              >
                <div className="flex items-center justify-between gap-2 min-h-[40px]">
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="max-w-full truncate text-base" title={category.categoryName}>{category.categoryName}</span>
                    <div className="flex shrink-0 gap-1 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-200 motion-reduce:transition-none">
                      {category.isTop && (
                        <span className={`inline-flex items-center rounded border px-2 py-0.5 text-xs ${selectedCategory === category.categoryId
                          ? 'border-white/20 text-white/80'
                          : 'border-gray-200 text-gray-600'
                          }`}>
                          置顶
                        </span>
                      )}
                      {category.status && <span className={`inline-flex items-center rounded border px-2 py-0.5 text-xs ${selectedCategory === category.categoryId
                        ? 'border-white/20 text-white/80'
                        : 'border-gray-200 text-gray-600'
                        }`}>
                        {category.status === 'completed' ? '已完成' : '进行中'}
                      </span>}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center whitespace-nowrap tabular-nums">
                    <span className={`text-sm ${selectedCategory === category.categoryId
                      ? 'text-white/60'
                      : 'text-gray-500'
                      }`}>
                      {category.count} 篇
                    </span>
                  </div>
                </div>
              </button>
              {selectedCategory === category.categoryId && category.sourceId && (
                <Link
                  href={`/api/rss?type=articles&categoryId=${category.sourceId}`}
                  prefetch={false}
                  target="_blank"
                  aria-label={`订阅 ${category.categoryName} 分类`}
                  className="absolute right-2 top-1/2 -translate-y-1/2 grid size-6 place-items-center rounded-sm text-orange-500 hover:text-orange-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500"
                  title={`订阅 ${category.categoryName} 分类`}
                >
                  <RssIcon className="w-3 h-3" isSelected={true} />
                </Link>
              )}
              </div>
            ))}
          </nav>
        </div>
      </div>

      <div className="min-w-0 flex-1 border-r bg-white">
        <div className="sticky top-0 h-dvh overflow-y-auto overscroll-contain custom-scrollbar-thin">
          <nav className="blog-content-gutter p-4 md:px-8">
            <div className="flex justify-between items-center gap-3 mb-4">
              <h2 className="min-w-0 flex-1 text-lg font-bold [overflow-wrap:anywhere]">
                {activeCategory?.categoryName || '所有文章'}
              </h2>
              {activeCategory?.sourceId && (
                <Link
                  href={`/api/rss?type=articles&categoryId=${activeCategory.sourceId}`}
                  prefetch={false}
                  target="_blank"
                  aria-label="订阅当前分类"
                  className="grid size-6 shrink-0 place-items-center rounded-sm text-black hover:text-orange-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500"
                  title="订阅当前分类"
                >
                  <RssIcon className="w-4 h-4" isSelected={false} />
                </Link>
              )}
            </div>

            {loading && <ArticleSkeletonDesktop />}
            {loadError && <p role="alert" className="mb-4 rounded-lg border border-gray-200 p-4 text-sm text-gray-600">{loadError}</p>}
            {filteredArticles.map((article) => (
              <Fragment key={article._id}>
                {notesTitle && 'href' in article && article._id === activeCategory?.notes?.[0]?._id && (
                  <h3 className="mb-2 px-2 text-sm font-medium text-gray-600">{notesTitle}</h3>
                )}
                <div
                  className="relative w-full text-left p-2 rounded-lg mb-2 hover:bg-gray-100"
                >
                  <button
                    type="button"
                    aria-label={article.title}
                    title={article.title}
                    onClick={() => handleArticleClick(article)}
                    className="absolute inset-0 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gray-500"
                  />
                  <div className="pointer-events-none flex flex-col">
                    <span className="font-medium truncate" title={article.title}>{article.title}</span>
                    {'href' in article ? (
                      <span className="mt-1 truncate text-sm opacity-60">{article.summary}</span>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-2 mt-1">
                        <span className="text-sm tabular-nums opacity-60">
                          {new Date(article.createdAt).toLocaleDateString()}
                        </span>
                        <div className="flex shrink-0 items-center text-gray-500 text-xs tabular-nums gap-4">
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
              <div className="flex items-center justify-center h-32 text-gray-500">
                暂无文章
              </div>
            )}
          </nav>
        </div>
      </div>
    </div>
  )
};
