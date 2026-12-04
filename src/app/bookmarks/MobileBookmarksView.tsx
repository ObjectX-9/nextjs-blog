"use client";

import MediaCardSkeleton from "@/components/MediaCardSkeleton";
import { SkeletonStatus } from "@/components/ui/skeleton";
import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { IBookmark, IBookmarkCategory } from "../model/bookmark";
import { RssIcon } from "@/components/icons/RssIcon";
import { getHostname } from "@/utils/url";
import SiteScreenshot from "@/components/SiteScreenshot";

interface MobileBookmarksViewProps {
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
    showMobileList: boolean;
    setShowMobileList: (show: boolean) => void;
    loading: boolean;
    loadError?: string;
}

export function MobileBookmarksView({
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
    showMobileList,
    setShowMobileList,
    loading,
    loadError,
}: MobileBookmarksViewProps) {
    const mobileContentRef = useRef<HTMLDivElement>(null);
    const searchBoxId = useId();
    const [failedCovers, setFailedCovers] = useState(() => new Set<string>());

    useEffect(() => {
        if (mobileContentRef.current) mobileContentRef.current.scrollTop = 0;
    }, [bookmarks]);
    // 只有在搜索模式时，显示书签列表，选择分类不自动跳转
    useEffect(() => {
        if (isSearchMode) {
            setShowMobileList(true);
        } else {
            setShowMobileList(false);
        }
    }, [isSearchMode, setShowMobileList]);

    const handleCategoryClick = (category: IBookmarkCategory) => {
        setSelectedCategory(category._id?.toString() || null);
        setShowMobileList(true);
    }

    return (
        <>
            {showMobileList ? (
                <div className="flex h-dvh flex-col bg-white">
                    <div className="sticky top-0 bg-white border-b">
                        <div className="px-4 py-3">
                            <button
                                type="button"
                                onClick={() => {
                                    setShowMobileList(false);
                                    // 如果是搜索模式，不需要额外处理，主页面会自动处理
                                }}
                                className="inline-flex min-h-11 min-w-11 items-center rounded-sm text-sm text-gray-500 hover:text-gray-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500"
                            >
                                {isSearchMode ? "返回" : "返回分类"}
                            </button>
                        </div>
                        <div className="px-4 pb-3">
                            <div className="flex justify-between items-center gap-3 mb-3">
                                <h2 className="min-w-0 flex-1 text-xl font-bold [overflow-wrap:anywhere]">
                                    {displayTitle || (Array.isArray(categories) &&
                                        categories.find(
                                            (cat) => cat._id?.toString() === selectedCategory
                                        )?.name)}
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
                                            className="grid size-11 shrink-0 place-items-center rounded-full text-orange-500 hover:bg-orange-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500"
                                            title="订阅当前分类"
                                        >
                                            <RssIcon className="w-4 h-4" isSelected={true} />
                                        </Link>
                                    )}
                                </div>
                            </div>

                            {/* 搜索框 */}
                            {showSearchBox && (
                                <div id={searchBoxId} className="w-full">
                                    {searchBox}
                                </div>
                            )}
                        </div>
                    </div>
                    <div ref={mobileContentRef} className="min-h-0 flex-1 p-4 pb-24 space-y-4 overflow-y-auto custom-scrollbar-thin">
                        {loadError && <p role="alert" className="rounded-lg border border-gray-200 p-4 text-sm text-gray-600">{loadError}</p>}
                        {!loading && !loadError && bookmarks.length === 0 && (
                            <p role="status" className="py-10 text-center text-sm text-gray-500">
                                {isSearchMode ? "没有找到匹配的书签" : "此分类暂无书签"}
                            </p>
                        )}
                        {loading && (
                            <>
                                <SkeletonStatus>正在加载书签</SkeletonStatus>
                                {[0, 1, 2].map((index) => <MediaCardSkeleton key={index} />)}
                            </>
                        )}
                        {Array.isArray(bookmarks) &&
                            bookmarks.map((bookmark) => (
                                <Link
                                    href={bookmark.url}
                                    key={bookmark._id?.toString()}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="block border border-gray-200 rounded-lg overflow-hidden focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500"
                                >
                                    <div className="aspect-video bg-gray-100 p-4">
                                        {bookmark.imageUrl && !failedCovers.has(bookmark.imageUrl) ? (
                                            <div className="relative h-full w-full">
                                                <Image
                                                    src={bookmark.imageUrl}
                                                    alt={bookmark.title}
                                                    fill
                                                    sizes="calc(100vw - 4rem)"
                                                    className="rounded-lg object-contain"
                                                    onError={() => setFailedCovers((previous) => new Set(previous).add(bookmark.imageUrl!))}
                                                />
                                            </div>
                                        ) : (
                                            <SiteScreenshot unoptimized url={bookmark.url} title={bookmark.title} sizes="calc(100vw - 4rem)" className="relative h-full w-full">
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
                </div>
            ) : (
                <div className="custom-scrollbar-thin h-dvh overflow-y-auto p-4 pb-24">
                    <div className="flex justify-between items-center mb-6">
                        <h1 className="text-2xl font-bold">书签</h1>
                        <div className="flex items-center space-x-2">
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
                            <Link
                                href="/api/rss"
                                prefetch={false}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="订阅全部书签"
                                className="grid size-11 shrink-0 place-items-center rounded-full text-orange-500 hover:bg-orange-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500"
                                title="订阅全部书签"
                            >
                                <RssIcon className="w-5 h-5" isSelected={true} />
                            </Link>
                        </div>
                    </div>

                    {/* 搜索框 */}
                    {showSearchBox && (
                        <div id={searchBoxId} className="mb-6">
                            {searchBox}
                        </div>
                    )}
                    <div className="space-y-2">
                        {Array.isArray(categories) &&
                            categories.map((category) => (
                                <button
                                    key={category._id?.toString()}
                                    type="button"
                                    aria-pressed={selectedCategory === category._id?.toString()}
                                    className="block w-full p-3 rounded-lg border border-gray-200 text-left hover:bg-gray-50 [overflow-wrap:anywhere] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500"
                                    onClick={() => handleCategoryClick(category)}
                                >
                                    <div className="flex justify-between items-center">
                                        <div className="min-w-0 flex-1">
                                            <div className="font-medium">{category.name}</div>
                                            <div className="text-sm text-gray-500 tabular-nums">
                                                {categoryBookmarkCounts[category._id?.toString() || ""] ||
                                                    0}{" "}
                                                个站点
                                            </div>
                                        </div>
                                    </div>
                                </button>
                            ))}
                    </div>
                </div>
            )}
        </>
    );
} 
