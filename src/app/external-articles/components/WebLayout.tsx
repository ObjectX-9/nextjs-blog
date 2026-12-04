'use client';

import ExternalArticleSkeleton from "./ExternalArticleSkeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { IExternalArticle, ExternalArticleCountByCategory } from '@/app/model/external-article';
import { Link2 } from 'lucide-react';

interface WebLayoutProps {
    categories: ExternalArticleCountByCategory[];
    articles: IExternalArticle[];
    selectedCategory: string | null;
    loading: boolean;
    listLoading?: boolean;
    loadError?: string;
    onCategorySelect: (categoryId: string) => void;
    getCategoryName: (categoryId: string) => string;
}

export default function WebLayout({
    categories,
    articles,
    selectedCategory,
    loading,
    listLoading = false,
    loadError,
    onCategorySelect,
    getCategoryName
}: WebLayoutProps) {
    return (
        <div className="flex min-h-dvh">
            {/* Sidebar */}
            <aside className="blog-section-sidebar h-dvh w-64 shrink-0 overflow-y-auto overscroll-contain border-r bg-white">
                <nav className="p-4">
                    {loading ? (
                        <div className="space-y-2">
                            {[...Array(3)].map((_, i) => (
                                <div key={i} className="flex h-11 items-center justify-between gap-3 px-2">
                                    <Skeleton className="h-4 w-24" />
                                    <Skeleton className="h-3 w-12" />
                                </div>
                            ))}
                        </div>
                    ) : categories.length === 0 ? (
                        <div className="text-center py-8 text-gray-500">
                            <p className="text-sm">暂无分类</p>
                        </div>
                    ) : (
                        categories.map((category) => (
                            <button
                                key={category.categoryId}
                                type="button"
                                aria-pressed={selectedCategory === category.categoryId}
                                onClick={() => onCategorySelect(category.categoryId)}
                                className={`min-h-11 w-full text-left p-2 rounded-lg mb-2 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gray-500 ${selectedCategory === category.categoryId
                                    ? "bg-black text-white"
                                    : "hover:bg-gray-100"
                                    }`}
                            >
                                <div className="flex justify-between items-center gap-2">
                                    <span className="min-w-0 [overflow-wrap:anywhere]">{category.categoryName}</span>
                                    <span className="shrink-0 whitespace-nowrap text-sm tabular-nums opacity-60">
                                        {category.count || 0} 篇文章
                                    </span>
                                </div>
                            </button>
                        ))
                    )}
                </nav>
            </aside>
            {/* Main Content */}
            <main className="min-w-0 flex-1 p-8 h-dvh overflow-y-auto overscroll-contain">
                <h2 className="text-2xl font-bold mb-6 [overflow-wrap:anywhere]">
                    {categories.find((cat) => cat.categoryId === selectedCategory)?.categoryName || '外部文章'}
                </h2>
                <div className="space-y-1">
                    {loading || listLoading ? <ExternalArticleSkeleton /> : loadError ? (
                        <p role="alert" className="rounded-lg border border-gray-200 p-4 text-sm text-gray-600">{loadError}</p>
                    ) : articles.length === 0 ? (
                        <div role="status" className="text-center py-12 text-gray-500">
                            <p className="text-lg">该分类下暂无外部文章</p>
                        </div>
                    ) : (
                        articles.map((article) => (
                            <a
                                key={article._id}
                                href={article.url || undefined}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="block rounded-lg p-2 hover:bg-gray-100 transition-colors cursor-pointer [overflow-wrap:anywhere] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500 motion-reduce:transition-none"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                                    <h3 className="min-w-0 font-medium flex items-center gap-2 flex-1">
                                        <Link2 size={14} aria-hidden="true" className="shrink-0" />
                                        {article.title}
                                    </h3>
                                    <div className="flex min-w-0 max-w-full flex-wrap items-center gap-x-4 gap-y-2 text-sm text-gray-500">
                                        <span className="max-w-full bg-gray-100 px-2 py-1 rounded text-xs">
                                            {getCategoryName(article.categoryId)}
                                        </span>
                                        <span className="shrink-0 whitespace-nowrap tabular-nums">
                                            收录于 {new Date(article.createdAt!).toLocaleDateString()}
                                        </span>
                                    </div>
                                </div>
                            </a>
                        ))
                    )}
                </div>
            </main>
        </div>
    );
}
