"use client";

import { useEffect, useRef } from "react";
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
}: WebBookmarksViewProps) {
    const mainContentRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (mainContentRef.current) mainContentRef.current.scrollTop = 0;
    }, [bookmarks]);

    return (
        <div className="flex min-h-screen">
            {/* Sidebar */}
            <aside className="blog-section-sidebar custom-scrollbar-thin h-screen w-64 shrink-0 overflow-y-auto border-r bg-white">
                <nav className="p-4">
                    <div className="flex justify-between items-center mb-4">
                        <h3 className="font-medium">分类</h3>
                        <Link
                            href="/api/rss"
                            target="_blank"
                            className="text-orange-500 hover:text-orange-600 flex items-center"
                            title="订阅全部书签"
                        >
                            <RssIcon className="w-4 h-4" isSelected={false} />
                        </Link>
                    </div>
                    {Array.isArray(categories) &&
                        categories.map((category) => (
                            <button
                                key={category._id?.toString()}
                                onClick={() =>
                                    setSelectedCategory(category._id?.toString() || null)
                                }
                                className={`w-full text-left p-2 rounded-lg mb-2 ${selectedCategory === category._id?.toString()
                                    ? "bg-black text-white"
                                    : "hover:bg-gray-100"
                                    }`}
                            >
                                <div className="flex justify-between items-center">
                                    <span>{category.name}</span>
                                    <div className="flex items-center">
                                        <span className="text-sm opacity-60 mr-2">
                                            {categoryBookmarkCounts[category._id?.toString() || ""] ||
                                                0}{" "}
                                            个站点
                                        </span>
                                        {selectedCategory === category._id?.toString() && (
                                            <Link
                                                href={`/api/rss?categoryId=${category._id}`}
                                                target="_blank"
                                                onClick={(e) => e.stopPropagation()}
                                                className={`text-orange-500 hover:text-orange-600`}
                                                title={`订阅 ${category.name} 分类`}
                                            >
                                                <RssIcon className="w-3 h-3" isSelected={true} />
                                            </Link>
                                        )}
                                    </div>
                                </div>
                            </button>
                        ))}
                </nav>
            </aside>

            {/* Main Content */}
            <main
                ref={mainContentRef}
                className="blog-content-gutter min-w-0 flex-1 p-8 overflow-y-auto custom-scrollbar-thin"
                style={{ height: 'calc(100vh - 0px)' }}
            >
                <div className="flex flex-col space-y-4 mb-6">
                    <div className="flex justify-between items-center">
                        <h2 className="text-2xl font-bold">
                            {displayTitle || (Array.isArray(categories) &&
                                categories.find((cat) => cat._id?.toString() === selectedCategory)
                                    ?.name)}
                        </h2>
                        <div className="flex items-center space-x-2">
                            {/* 搜索图标 */}
                            <button
                                onClick={toggleSearchBox}
                                className={`group relative p-2 rounded-full transition-all duration-200 ${showSearchBox
                                    ? 'bg-gray-100 text-gray-700 shadow-md'
                                    : 'text-gray-500 hover:bg-gray-100 hover:text-gray-700 hover:shadow-sm'
                                    } active:scale-95`}
                                title={showSearchBox ? "隐藏搜索框" : "显示搜索框"}
                            >
                                <svg
                                    className="w-5 h-5 transition-transform duration-200 group-hover:scale-110"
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
                                    <div className="absolute -top-1 -right-1 w-3 h-3 bg-gray-600 rounded-full animate-pulse" />
                                )}
                            </button>

                            {/* RSS订阅图标 */}
                            {selectedCategory && !isSearchMode && (
                                <Link
                                    href={`/api/rss?categoryId=${selectedCategory}`}
                                    target="_blank"
                                    className="text-orange-500 hover:text-orange-600 flex items-center"
                                    title="订阅当前分类"
                                >
                                    <RssIcon className="w-5 h-5" isSelected={false} />
                                </Link>
                            )}
                        </div>
                    </div>

                    {/* 搜索框 */}
                    {showSearchBox && (
                        <div className="flex justify-center">
                            {searchBox}
                        </div>
                    )}
                </div>
                <div className="blog-card-grid grid grid-cols-2 gap-6 w-full">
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
                                className="blog-glass-card block min-w-0 border border-gray-200 rounded-lg overflow-hidden hover:shadow-lg transition-shadow w-full"
                            >
                                <div className="aspect-video bg-gray-100 p-4">
                                    {bookmark.imageUrl ? (
                                        <div className="relative h-full w-full">
                                            <Image
                                                src={bookmark.imageUrl}
                                                alt={bookmark.title}
                                                fill
                                                sizes={coverSizes}
                                                className="rounded-lg object-contain"
                                            />
                                        </div>
                                    ) : (
                                        <SiteScreenshot unoptimized url={bookmark.url} title={bookmark.title} sizes={coverSizes} className="relative h-full w-full">
                                            <div className="flex h-full items-center justify-center text-sm text-gray-400">
                                                {bookmark.title}
                                            </div>
                                        </SiteScreenshot>
                                    )}
                                </div>
                                <div className="break-words p-4 [overflow-wrap:anywhere]">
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
