"use client";

import { useState, useEffect, useLayoutEffect, useCallback } from "react";
import type { BookmarkOverview, IBookmark, IBookmarkCategory } from "../model/bookmark";
import { bookmarksBusiness } from "@/app/business/bookmarks";
import { BookmarksSkeleton } from "@/components/bookmarks/BookmarksSkeleton";
import { WebBookmarksView } from "./WebBookmarksView";
import { MobileBookmarksView } from "./MobileBookmarksView";
import { SearchBox } from "./SearchBox";
import { useDeviceDetection } from "@/hooks/useDeviceDetection";

const EMPTY_BOOKMARKS: IBookmark[] = [];
const MOBILE_BREAKPOINT = 1024;
const CATEGORY_CACHE_TTL = 30_000;
type CategoryBookmarks = { bookmarks: IBookmark[]; fetchedAt: number };

export default function Bookmarks() {
  const isMobile = useDeviceDetection(MOBILE_BREAKPOINT);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [categories, setCategories] = useState<IBookmarkCategory[]>([]);
  const [bookmarksByCategory, setBookmarksByCategory] = useState(() => new Map<string, CategoryBookmarks>());
  const [categoryBookmarkCounts, setCategoryBookmarkCounts] = useState<
    Record<string, number>
  >({});
  const [isLoading, setIsLoading] = useState(true);
  const [overviewFailed, setOverviewFailed] = useState(false);
  const [showMobileList, setShowMobileList] = useState(false);
  const [loadingCategory, setLoadingCategory] = useState<string | null>(null);
  const [failedCategory, setFailedCategory] = useState<string | null>(null);

  // 搜索相关状态
  const [searchResults, setSearchResults] = useState<IBookmark[]>([]);
  const [isSearchMode, setIsSearchMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showSearchBox, setShowSearchBox] = useState(false);

  // 处理搜索结果
  const handleSearchResults = useCallback((results: IBookmark[], isSearching: boolean, query: string) => {
    setSearchResults(results);
    setIsSearchMode(isSearching);
    setSearchQuery(query);
  }, []);

  // 切换搜索框显示状态
  const toggleSearchBox = useCallback(() => {
    setShowSearchBox(prev => !prev);
  }, []);

  const saveCategoryBookmarks = useCallback((categoryId: string, bookmarks: IBookmark[]) => {
    const entry = { bookmarks, fetchedAt: Date.now() };
    setBookmarksByCategory(previous => new Map(previous).set(categoryId, entry));
  }, []);

  useLayoutEffect(() => {
    setOverviewFailed(false);
    const applyOverview = ({ categories: stats, bookmarks }: BookmarkOverview) => {
      setCategories(stats.map(({ categoryId, categoryName }) => ({
        _id: categoryId,
        name: categoryName,
        bookmarks: [],
      })));
      setCategoryBookmarkCounts(Object.fromEntries(stats.map(({ categoryId, count }) => [categoryId, count])));
      const first = stats[0]?.categoryId;
      if (first) {
        if (bookmarks) saveCategoryBookmarks(first, bookmarks);
        setSelectedCategory(first);
      }
    };

    const startsOnMobile = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 0.02}px)`).matches;
    const cached = bookmarksBusiness.peekBookmarkOverview(startsOnMobile);
    if (cached) {
      applyOverview(cached);
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    queueMicrotask(() => {
      if (signal.aborted) return;
      const initialData = startsOnMobile
        ? bookmarksBusiness.getBookmarkCategoryStats('recent', signal).then(categories => ({ categories, bookmarks: null }))
        : bookmarksBusiness.getBookmarkOverview(signal);
      initialData
        .then((overview) => {
          if (!signal.aborted) applyOverview(overview);
        })
        .catch((error) => {
          if (!signal.aborted) {
            console.error("Failed to load bookmarks:", error);
            setOverviewFailed(true);
          }
        })
        .finally(() => {
          if (!signal.aborted) setIsLoading(false);
        });
    });
    return () => controller.abort();
  }, [saveCategoryBookmarks]);

  const categoryEntry = selectedCategory ? bookmarksByCategory.get(selectedCategory) : undefined;
  const showCategoryBookmarks = !isMobile || showMobileList;
  useEffect(() => {
    if (!showCategoryBookmarks || !selectedCategory || isSearchMode) return;
    if (categoryEntry && Date.now() - categoryEntry.fetchedAt < CATEGORY_CACHE_TTL) return;

    const controller = new AbortController();
    const { signal } = controller;
    setLoadingCategory(selectedCategory);
    setFailedCategory(null);
    bookmarksBusiness.getBookmarks({ categoryId: selectedCategory }, signal)
      .then((bookmarks) => {
        if (!signal.aborted) saveCategoryBookmarks(selectedCategory, bookmarks);
      })
      .catch((error) => {
        if (!signal.aborted) {
          console.error("Failed to load bookmarks:", error);
          setFailedCategory(selectedCategory);
        }
      })
      .finally(() => {
        if (!signal.aborted) setLoadingCategory(null);
      });
    return () => controller.abort();
  }, [showCategoryBookmarks, selectedCategory, isSearchMode, categoryEntry, saveCategoryBookmarks]);

  const categoryBookmarks = categoryEntry?.bookmarks;
  const displayBookmarks = isSearchMode ? searchResults : categoryBookmarks ?? EMPTY_BOOKMARKS;
  const displayTitle = isSearchMode
    ? `搜索结果: "${searchQuery}" (${searchResults.length}个)`
    : null;

  if (isLoading) {
    return (
      <div className="min-h-dvh bg-white flex-1">
        <div className="lg:hidden">
          <BookmarksSkeleton isMobile={true} />
        </div>
        <div className="hidden lg:block">
          <BookmarksSkeleton />
        </div>
      </div>
    );
  }

  if (overviewFailed) {
    return (
      <div role="alert" className="flex h-dvh min-w-0 flex-1 items-center justify-center bg-white px-4 text-center text-gray-500">
        书签暂时无法加载，请稍后刷新重试。
      </div>
    );
  }

  const viewProps = {
    categories,
    selectedCategory,
    setSelectedCategory,
    bookmarks: displayBookmarks,
    categoryBookmarkCounts,
    searchBox: <SearchBox onSearchResults={handleSearchResults} initialQuery={searchQuery} />,
    displayTitle,
    isSearchMode,
    showSearchBox,
    toggleSearchBox,
    loading: !isSearchMode && selectedCategory !== null && !categoryBookmarks
      && (loadingCategory === selectedCategory || failedCategory !== selectedCategory),
    loadError: !isSearchMode && failedCategory !== null && failedCategory === selectedCategory
      ? categoryBookmarks ? "分类更新失败，当前显示上次加载的内容。" : "分类书签暂时无法加载，请稍后刷新重试。"
      : undefined,
  };
  return (
    <div className="min-h-dvh bg-white flex-1">
      {isMobile ? (
        <MobileBookmarksView
          {...viewProps}
          showMobileList={showMobileList}
          setShowMobileList={setShowMobileList}
        />
      ) : <WebBookmarksView {...viewProps} />}
    </div>
  );
}
