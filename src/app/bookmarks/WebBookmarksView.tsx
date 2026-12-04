"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { IBookmark, IBookmarkCategory } from "../model/bookmark";
import { RssIcon } from "@/components/icons/RssIcon";
import { getHostname } from "@/utils/url";
import SiteScreenshot from "@/components/SiteScreenshot";
import MediaCardSkeleton from "@/components/MediaCardSkeleton";
import { SkeletonStatus } from "@/components/ui/skeleton";

// 超宽屏自动分栏时，卡片内图片的展示宽度上限约为 484px。
const coverSizes = "(min-width: 1536px) 484px, (min-width: 1280px) calc(50vw - 348px), calc(50vw - 324px)";

interface WebBookmarksViewProps {
    categories: IBookmarkCategory[];
    selectedCategory: string | null;
    setSelectedCategory: (categoryId: string | null) => void;
    bookmarks: IBookmark[];
    categoryBookmarkCounts: Record<string, number>;
    searchBox: React.ReactNode;
    displayTitle: string | null;
    isSearchMode: boolean;
    showSearchBox: boolean;
    toggleSearchBox: () => void;
    loading: boolean;
    loadError?: string;
}

export function WebBookmarksView({
    categories,
    selectedCategory,
    setSelectedCategory,
    bookmarks,
    categoryBookmarkCounts,
    searchBox,
    displayTitle,
    isSearchMode,
    showSearchBox,
    toggleSearchBox,
    loading,
    loadError,
}: WebBookmarksViewProps) {
    const mainContentRef = useRef<HTMLDivElement>(null);
    const searchBoxId = useId();
    const [failedCovers, setFailedCovers] = useState(() => new Set<string>());

    useEffect(() => {
        if (mainContentRef.current) mainContentRef.current.scrollTop = 0;
    }, [bookmarks]);

    return (
        <div className="flex min-h-dvh">
            {/* Sidebar */}
            <aside className="blog-section-sidebar custom-scrollbar-thin h-dvh w-64 shrink-0 overflow-y-auto border-r bg-white">
                <nav className="p-4">
                    <div className="flex justify-between items-center mb-4">
                        <h3 className="font-medium">分类</h3>
                        <Link
                            href="/api/rss"
                            prefetch={false}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="订阅全部书签"
                            className="grid size-6 shrink-0 place-items-center rounded-sm text-orange-500 hover:text-orange-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500"
                            title="订阅全部书签"
                        >
                            <RssIcon className="w-4 h-4" isSelected={false} />
                        </Link>
                    </div>
                    {Array.isArray(categories) &&
                        categories.map((category) => (
                            <div key={category._id?.toString()} className="relative mb-2">
                            <button
                                type="button"
                                aria-pressed={selectedCategory === category._id?.toString()}
                                onClick={() =>
                                    setSelectedCategory(category._id?.toString() || null)
                                }
                                className={`min-h-11 w-full text-left p-2 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gray-500 ${selectedCategory === category._id?.toString()
                                    ? "bg-black text-white pr-9"
                                    : "hover:bg-gray-100"
                                    }`}
                            >
                                <div className="flex justify-between items-center gap-2">
                                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{category.name}</span>
                                    <div className="flex shrink-0 items-center whitespace-nowrap tabular-nums">
                                        <span className="text-sm opacity-60 mr-2">
                                            {categoryBookmarkCounts[category._id?.toString() || ""] ||
                                                0}{" "}
                                            个站点
                                        </span>
                                    </div>
                                </div>
                            </button>
                            {selectedCategory === category._id?.toString() && (
                                <Link
                                    href={`/api/rss?categoryId=${category._id}`}
                                    prefetch={false}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="absolute right-2 top-1/2 -translate-y-1/2 grid size-6 place-items-center rounded-sm text-orange-500 hover:text-orange-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-400"
                                    title={`订阅 ${category.name} 分类`}
                                    aria-label={`订阅 ${category.name} 分类`}
                                >
                                    <RssIcon className="w-3 h-3" isSelected={true} />
                                </Link>
                            )}
                            </div>
                        ))}
                </nav>
            </aside>

            {/* Main Content */}
            <main
                ref={mainContentRef}
                className="blog-content-gutter h-dvh min-w-0 flex-1 p-8 overflow-y-auto custom-scrollbar-thin"
            >
                <div className="flex flex-col space-y-4 mb-6">
                    <div className="flex justify-between items-center gap-3">
                        <h2 className="min-w-0 flex-1 text-2xl font-bold [overflow-wrap:anywhere]">
                            {displayTitle || (Array.isArray(categories) &&
                                categories.find((cat) => cat._id?.toString() === selectedCategory)
                                    ?.name)}
                        </h2>
                        <div className="flex shrink-0 items-center space-x-2">
                            {/* 搜索图标 */}
                            <button
                                onClick={toggleSearchBox}
                                aria-expanded={showSearchBox}
                                aria-controls={searchBoxId}
                                aria-label={showSearchBox ? "隐藏搜索框" : "显示搜索框"}
                                className={`group relative grid size-11 shrink-0 place-items-center rounded-full transition-[background-color,color,box-shadow,transform] duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500 motion-reduce:transition-none ${showSearchBox
                                    ? 'bg-gray-100 text-gray-700 shadow-md'
                                    : 'text-gray-500 hover:bg-gray-100 hover:text-gray-700 hover:shadow-sm'
                                    } motion-safe:active:scale-95`}
                                title={showSearchBox ? "隐藏搜索框" : "显示搜索框"}
                            >
                                <svg
                                    className="w-5 h-5 motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:scale-110"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                    strokeWidth={2.5}
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                                    />
                                </svg>
                                {/* 激活时的小点指示器 */}
                                {showSearchBox && (
                                    <div className="absolute -top-1 -right-1 w-3 h-3 bg-gray-600 rounded-full" />
                                )}
                            </button>

                            {/* RSS订阅图标 */}
                            {selectedCategory && !isSearchMode && (
                                <Link
                                    href={`/api/rss?categoryId=${selectedCategory}`}
                                    prefetch={false}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label="订阅当前分类"
                                    className="grid size-6 shrink-0 place-items-center rounded-sm text-orange-500 hover:text-orange-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500"
                                    title="订阅当前分类"
                                >
                                    <RssIcon className="w-5 h-5" isSelected={false} />
                                </Link>
                            )}
                        </div>
                    </div>

                    {/* 搜索框 */}
                    {showSearchBox && (
                        <div id={searchBoxId} className="flex justify-center">
                            {searchBox}
                        </div>
                    )}
                </div>
                <div className="blog-card-grid grid grid-cols-2 gap-6 w-full">
                    {loadError && <p role="alert" className="col-span-full rounded-lg border border-gray-200 p-4 text-sm text-gray-600">{loadError}</p>}
                    {!loading && !loadError && bookmarks.length === 0 && (
                        <p role="status" className="col-span-full py-10 text-center text-sm text-gray-500">
                            {isSearchMode ? "没有找到匹配的书签" : "此分类暂无书签"}
                        </p>
                    )}
                    {loading && (
                        <>
                            <SkeletonStatus>正在加载书签</SkeletonStatus>
                            {[0, 1, 2, 3].map((index) => <MediaCardSkeleton key={index} />)}
                        </>
                    )}
                    {Array.isArray(bookmarks) &&
                        bookmarks.map((bookmark) => (
                            <Link
                                href={bookmark.url}
                                key={bookmark._id?.toString()}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="blog-glass-card block min-w-0 border border-gray-200 rounded-lg overflow-hidden hover:shadow-lg transition-shadow w-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500 motion-reduce:transition-none"
                            >
                                <div className="aspect-video bg-gray-100 p-4">
                                    {bookmark.imageUrl && !failedCovers.has(bookmark.imageUrl) ? (
                                        <div className="relative h-full w-full">
                                            <Image
                                                src={bookmark.imageUrl}
                                                alt={bookmark.title}
                                                fill
                                                sizes={coverSizes}
                                                className="rounded-lg object-contain"
                                                onError={() => setFailedCovers((previous) => new Set(previous).add(bookmark.imageUrl!))}
                                            />
                                        </div>
                                    ) : (
                                        <SiteScreenshot unoptimized url={bookmark.url} title={bookmark.title} sizes={coverSizes} className="relative h-full w-full">
                                            <div className="flex h-full items-center justify-center px-3 text-center text-sm text-gray-500 [overflow-wrap:anywhere]">
                                                {bookmark.title}
                                            </div>
                                        </SiteScreenshot>
                                    )}
                                </div>
                                <div className="p-4 [overflow-wrap:anywhere]">
                                    <h3 className="font-medium mb-2">{bookmark.title}</h3>
                                    <p className="text-sm text-gray-600 mb-2">
                                        {bookmark.description}
                                    </p>
                                    <div className="text-sm text-gray-500">
                                        {getHostname(bookmark.url)}
                                    </div>
                                </div>
                            </Link>
                        ))}
                </div>
            </main>
        </div>
    );
} 
