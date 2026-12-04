'use client';

import ExternalArticleSkeleton from "./ExternalArticleSkeleton";
import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";
import { IExternalArticle, ExternalArticleCountByCategory } from '@/app/model/external-article';
import { Link2 } from 'lucide-react';

interface MobileLayoutProps {
    categories: ExternalArticleCountByCategory[];
    articles: IExternalArticle[];
    selectedCategory: string | null;
    loading: boolean;
    loadError?: string;
    showMobileList: boolean;
    onCategorySelect: (categoryId: string) => void;
    onShowMobileList: (show: boolean) => void;
    getCategoryName: (categoryId: string) => string;
}

export default function MobileLayout({
    categories,
    articles,
    selectedCategory,
    loading,
    loadError,
    showMobileList,
    onCategorySelect,
    onShowMobileList,
    getCategoryName
}: MobileLayoutProps) {
    return (
        <>
            {showMobileList ? (
                <div className="flex h-dvh flex-col bg-white">
                    <div className="sticky top-0 bg-white border-b">
                        <div className="px-4 py-1">
                            <button
                                type="button"
                                onClick={() => onShowMobileList(false)}
                                className="inline-flex min-h-11 min-w-11 items-center rounded-sm text-sm text-gray-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500"
                            >
                                返回分类
                            </button>
                        </div>
                        <div className="px-4 pb-3">
                            <h2 className="text-xl font-bold [overflow-wrap:anywhere]">
                                {categories.find((cat) => cat.categoryId === selectedCategory)?.categoryName}
                            </h2>
                        </div>
                    </div>
                    <div className="min-h-0 flex-1 p-4 pb-24 space-y-4 overflow-y-auto overscroll-contain">
                        {loading && <ExternalArticleSkeleton mobile />}
                        {loadError && <p role="alert" className="rounded-lg border border-gray-200 p-4 text-sm text-gray-600">{loadError}</p>}
                        {!loading && !loadError && articles.length === 0 && (
                            <p role="status" className="py-10 text-center text-sm text-gray-500">该分类下暂无外部文章</p>
                        )}
                        {articles.map((article) => (
                            <a
                                key={article._id}
                                href={article.url || undefined}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="block border border-gray-200 rounded-lg p-3 cursor-pointer [overflow-wrap:anywhere] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500"
                            >
                                <h3 className="font-medium flex items-center gap-2">
                                    <Link2 size={14} aria-hidden="true" className="shrink-0" />
                                    {article.title}
                                </h3>
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-gray-500 mt-2">
                                    <span className="max-w-full bg-gray-100 px-2 py-1 rounded text-xs">
                                        {getCategoryName(article.categoryId)}
                                    </span>
                                    <span className="shrink-0 whitespace-nowrap tabular-nums">
                                        收录于 {new Date(article.createdAt!).toLocaleDateString()}
                                    </span>
                                </div>
                            </a>
                        ))}
                    </div>
                </div>
            ) : (
                <div className="h-dvh overflow-y-auto overscroll-contain p-4 pb-24">
                    <h1 className="text-2xl font-bold mb-6">外部文章</h1>
                    <div className="space-y-2">
                        {loading && categories.length === 0 && (
                            <>
                                <SkeletonStatus>正在加载收录文章分类</SkeletonStatus>
                                {[0, 1, 2, 3].map((index) => (
                                    <div key={index} className="flex min-h-12 items-center gap-3 rounded-lg border border-zinc-100 px-3">
                                        <Skeleton className="h-4 w-24" />
                                        <Skeleton className="ml-auto h-3 w-10" />
                                    </div>
                                ))}
                            </>
                        )}
                        {!loading && categories.length === 0 && (
                            <p role="status" className="py-8 text-center text-sm text-gray-500">暂无分类</p>
                        )}
                        {categories.map((category) => (
                            <button
                                key={category.categoryId}
                                type="button"
                                aria-pressed={selectedCategory === category.categoryId}
                                onClick={() => {
                                    onCategorySelect(category.categoryId);
                                    onShowMobileList(true);
                                }}
                                className="min-h-11 w-full p-3 rounded-lg border border-gray-200 text-left focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gray-500"
                            >
                                <div className="flex justify-between items-center gap-3">
                                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{category.categoryName}</span>
                                    <span className="shrink-0 whitespace-nowrap text-sm text-gray-500 tabular-nums">
                                        {category.count || 0} 篇文章
                                    </span>
                                </div>
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </>
    );
}
