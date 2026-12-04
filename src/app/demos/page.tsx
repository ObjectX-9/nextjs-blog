"use client";

import MediaCardSkeleton from "@/components/MediaCardSkeleton";
import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";
import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { useDeviceDetection } from "@/hooks/useDeviceDetection";
import { useNearViewport } from "@/hooks/useNearViewport";
import { IDemo, IDemoCategory } from "../model/demo";

// Cache management functions
const CACHE_KEYS = {
  CATEGORIES: "demo_category_counts",
  DEMOS: "demo_demos_",
  LIKED_DEMOS: "demo_liked_",
  VIEWED_DEMOS: "demo_viewed_",
};
const DEMO_REFRESH_INTERVAL = 30_000;
const MOBILE_BREAKPOINT = 1024;

interface CacheData<T> {
  data: T;
  timestamp: number;
}

function getFromCache<T>(key: string): CacheData<T[]> | null {
  try {
    const item = localStorage.getItem(key);
    if (!item) return null;

    const parsed = JSON.parse(item) as CacheData<T[]>;
    if (!Array.isArray(parsed?.data)) return null;

    return parsed;
  } catch (error) {
    console.error('Error reading from cache:', error);
    return null;
  }
}

function setCache<T>(key: string, data: T): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify({ data, timestamp: Date.now() }));
  } catch {
    // Keep serving the fetched data if storage is unavailable.
  }
}

function readInteractions(key: string): Set<string> {
  try {
    const interactions: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    if (Array.isArray(interactions)) {
      return new Set(interactions.filter((id): id is string => typeof id === "string"));
    }
  } catch {
    // 可继续使用当前标签页的交互状态。
  }
  return new Set();
}

// 记录交互
const recordInteraction = (type: 'like' | 'view', demoId: string): void => {
  const key = type === 'like' ? CACHE_KEYS.LIKED_DEMOS : CACHE_KEYS.VIEWED_DEMOS;
  const interactions = readInteractions(key);
  if (interactions.has(demoId)) return;
  try {
    localStorage.setItem(key, JSON.stringify([...interactions.add(demoId)]));
  } catch {
    // 当前标签页仍保留这次交互。
  }
};

type DemoCategoryWithCount = IDemoCategory & { count: number };
type DemoList = { categoryId: string; items: IDemo[]; loading: boolean; failed?: boolean };
const EMPTY_DEMOS: IDemo[] = [];

function DemoPreview({ src, title }: { src?: string; title: string }) {
  const { ref, nearViewport } = useNearViewport<HTMLDivElement>(Boolean(src));
  const [failedSrc, setFailedSrc] = useState<string>();

  return (
    <div ref={ref} className="pointer-events-none aspect-video bg-gray-100 p-4">
      {src && nearViewport && (failedSrc === src ? (
        <p role="status" className="flex h-full items-center justify-center text-center text-sm text-gray-600">
          预览图暂时无法加载
        </p>
      ) : (
        <Image
          src={src}
          alt={title}
          width={400}
          height={225}
          className="w-full h-full object-contain rounded-lg"
          onError={() => setFailedSrc(src)}
        />
      ))}
    </div>
  );
}

export default function Demos() {
  const isMobile = useDeviceDetection(MOBILE_BREAKPOINT);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [categories, setCategories] = useState<DemoCategoryWithCount[]>([]);
  const [demoList, setDemoList] = useState<DemoList | null>(null);
  const [showMobileList, setShowMobileList] = useState(false);
  const [likedDemos, setLikedDemos] = useState(() => new Set<string>());
  const pendingLikes = useRef(new Set<string>());
  const viewedDemos = useRef(new Set<string>());
  const pendingViews = useRef(new Set<string>());
  const [overviewPending, setOverviewPending] = useState(true);
  const [overviewFailed, setOverviewFailed] = useState(false);
  const overviewDemos = useRef<{ categoryId: string; items: IDemo[] } | null>(null);
  const showDemos = !isMobile || showMobileList;
  const currentList = demoList?.categoryId === selectedCategory ? demoList : null;
  const demos = currentList?.items ?? EMPTY_DEMOS;
  const loadingDemos = Boolean(selectedCategory && (currentList?.loading ?? true));

  const incrementDemoCount = (demoId: string, field: 'likes' | 'views') => {
    setDemoList((previous) => {
      if (!previous || previous.categoryId !== selectedCategory) return previous;

      const items = previous.items.map((demo) => demo._id?.toString() === demoId
        ? { ...demo, [field]: (demo[field] || 0) + 1 }
        : demo);
      return { ...previous, items };
    });
  };

  useEffect(() => {
    setLikedDemos(readInteractions(CACHE_KEYS.LIKED_DEMOS));
    viewedDemos.current = readInteractions(CACHE_KEYS.VIEWED_DEMOS);

    const syncInteractions = (event: StorageEvent) => {
      if (event.key === null || event.key === CACHE_KEYS.LIKED_DEMOS) {
        setLikedDemos(readInteractions(CACHE_KEYS.LIKED_DEMOS));
      }
      if (event.key === null || event.key === CACHE_KEYS.VIEWED_DEMOS) {
        viewedDemos.current = readInteractions(CACHE_KEYS.VIEWED_DEMOS);
      }
    };
    window.addEventListener("storage", syncInteractions);
    return () => window.removeEventListener("storage", syncInteractions);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let requesting = false;
    const applyCategories = (items: DemoCategoryWithCount[]) => {
      setCategories(items);
      setSelectedCategory(current => (
        items.some(item => item._id?.toString() === current)
          ? current
          : items[0]?._id?.toString() ?? null
      ));
    };

    const cached = getFromCache<DemoCategoryWithCount>(CACHE_KEYS.CATEGORIES);
    if (cached) applyCategories(cached.data);
    const cachedAge = cached ? Date.now() - cached.timestamp : Infinity;
    const refreshDelay = cachedAge >= 0 && cachedAge < DEMO_REFRESH_INTERVAL
      ? DEMO_REFRESH_INTERVAL - cachedAge
      : 0;
    if (refreshDelay > 0) setOverviewPending(false);

    const fetchCategories = async (initial = false) => {
      if (requesting || (!initial && document.hidden)) return;
      requesting = true;
      try {
        const useOverview = initial && !window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 0.02}px)`).matches;
        const response = await fetch(`/api/demos/categories?view=${useOverview ? 'overview' : 'counts'}`, { signal: controller.signal });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const { categories: items, initialDemos }: {
          categories: DemoCategoryWithCount[];
          initialDemos?: { categoryId: string; items: IDemo[] } | null;
        } = await response.json();
        if (controller.signal.aborted) return;
        if (initialDemos) {
          setCache(`${CACHE_KEYS.DEMOS}${initialDemos.categoryId}`, initialDemos.items);
          overviewDemos.current = initialDemos;
        }
        applyCategories(items);
        setOverviewFailed(false);
        setCache(CACHE_KEYS.CATEGORIES, items);
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error('Error fetching categories:', error);
          setOverviewFailed(true);
        }
      } finally {
        requesting = false;
        if (initial && !controller.signal.aborted) setOverviewPending(false);
      }
    };

    let interval: ReturnType<typeof setInterval> | undefined;
    const startRefreshing = (initial: boolean) => {
      if (controller.signal.aborted) return;
      void fetchCategories(initial);
      interval = setInterval(() => void fetchCategories(), DEMO_REFRESH_INTERVAL);
    };
    const firstRefresh = refreshDelay > 0 ? setTimeout(() => startRefreshing(false), refreshDelay) : undefined;
    if (firstRefresh === undefined) queueMicrotask(() => startRefreshing(true));
    return () => {
      clearTimeout(firstRefresh);
      clearInterval(interval);
      controller.abort();
    };
  }, []);

  // 处理点赞
  const handleLike = async (demoId: string) => {
    if (likedDemos.has(demoId) || pendingLikes.current.has(demoId)) return;
    pendingLikes.current.add(demoId);
    
    try {
      const response = await fetch(`/api/demos/${demoId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ type: 'like' }),
      });
      
      if (response.ok) {
        recordInteraction('like', demoId);
        setLikedDemos(previous => new Set(previous).add(demoId));
        // 更新本地数据
        incrementDemoCount(demoId, 'likes');
      }
    } catch (error) {
      console.error('Error liking demo:', error);
    } finally {
      pendingLikes.current.delete(demoId);
    }
  };

  // 处理浏览
  const handleView = async (demoId: string) => {
    if (viewedDemos.current.has(demoId) || pendingViews.current.has(demoId)) return;
    pendingViews.current.add(demoId);
    
    try {
      const response = await fetch(`/api/demos/${demoId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ type: 'view' }),
      });
      
      if (response.ok) {
        recordInteraction('view', demoId);
        viewedDemos.current.add(demoId);
        // 更新本地数据
        incrementDemoCount(demoId, 'views');
      }
    } catch (error) {
      console.error('Error updating view count:', error);
    } finally {
      pendingViews.current.delete(demoId);
    }
  };

  useEffect(() => {
    if (!showDemos) return;

    if (!selectedCategory) {
      setDemoList(null);
      return;
    }

    const controller = new AbortController();
    const cacheKey = `${CACHE_KEYS.DEMOS}${selectedCategory}`;
    const initialItems = overviewDemos.current?.categoryId === selectedCategory ? overviewDemos.current.items : undefined;
    const cached = initialItems === undefined ? getFromCache<IDemo>(cacheKey) : null;
    setDemoList({ categoryId: selectedCategory, items: initialItems ?? cached?.data ?? EMPTY_DEMOS, loading: !initialItems && !cached });
    if (overviewPending) return;

    let requesting = false;
    const fetchDemos = async () => {
      if (requesting || document.hidden) return;
      requesting = true;
      try {
        const response = await fetch(`/api/demos?categoryId=${encodeURIComponent(selectedCategory)}`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const { demos: items } = await response.json();
        if (controller.signal.aborted) return;
        setDemoList({ categoryId: selectedCategory, items, loading: false });
        setCache(cacheKey, items);
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error('Error fetching demos:', error);
          setDemoList((previous) => previous?.categoryId === selectedCategory
            ? { ...previous, loading: false, failed: true }
            : previous);
        }
      } finally {
        requesting = false;
        if (!controller.signal.aborted) {
          setDemoList((previous) => previous?.categoryId === selectedCategory && previous.loading
            ? { ...previous, loading: false }
            : previous);
        }
      }
    };

    const cachedAge = initialItems ? 0 : cached ? Date.now() - cached.timestamp : Infinity;
    const firstRefreshDelay = cachedAge >= 0 && cachedAge < DEMO_REFRESH_INTERVAL
      ? DEMO_REFRESH_INTERVAL - cachedAge
      : 0;
    overviewDemos.current = null;

    let interval: ReturnType<typeof setInterval> | undefined;
    const startRefreshing = () => {
      void fetchDemos();
      interval = setInterval(fetchDemos, DEMO_REFRESH_INTERVAL);
    };
    const firstRefresh = firstRefreshDelay > 0 ? setTimeout(startRefreshing, firstRefreshDelay) : undefined;
    if (firstRefresh === undefined) startRefreshing();

    return () => {
      clearTimeout(firstRefresh);
      clearInterval(interval);
      controller.abort();
    };
  }, [selectedCategory, overviewPending, showDemos]);

  const categoryFeedback = (overviewFailed || (!overviewPending && categories.length === 0)) && (
    <p role={overviewFailed ? "alert" : "status"} className="mb-3 rounded-lg border border-gray-200 p-3 text-sm text-gray-600">
      {overviewFailed
        ? categories.length ? "分类更新失败，当前显示已缓存的分类。" : "分类暂时无法加载，请稍后刷新重试。"
        : "暂无演示分类"}
    </p>
  );

  const demoFeedback = currentList?.failed ? (
    <p role="alert" className="col-span-full rounded-lg border border-gray-200 p-4 text-sm text-gray-600">
      {demos.length ? "列表更新失败，当前显示上次加载的演示。" : "演示暂时无法加载，请稍后刷新重试。"}
    </p>
  ) : !overviewPending && !loadingDemos && selectedCategory && demos.length === 0 ? (
    <p role="status" className="col-span-full py-10 text-center text-sm text-gray-500">
      此分类暂无演示
    </p>
  ) : null;

  const renderCategoryPlaceholders = () => overviewPending && categories.length === 0 && (
    <>
      <SkeletonStatus>正在加载演示分类</SkeletonStatus>
      {[0, 1, 2, 3].map((index) => (
        <div key={index} className="mb-2 flex h-11 items-center gap-3 rounded-lg border border-zinc-100 px-3">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="ml-auto h-3 w-10" />
        </div>
      ))}
    </>
  );

  // Web layout
  const renderWebLayout = () => (
    <div className="flex min-h-dvh">
      {/* Sidebar */}
      <aside className="blog-section-sidebar h-dvh w-64 shrink-0 overflow-y-auto overscroll-contain border-r bg-white">
        <nav className="p-4">
          {renderCategoryPlaceholders()}
          {categoryFeedback}
          {categories.map((category) => (
            <button
              key={category._id?.toString()}
              type="button"
              aria-pressed={selectedCategory === category._id?.toString()}
              onClick={() =>
                setSelectedCategory(category._id?.toString() || null)
              }
              className={`min-h-11 w-full text-left p-2 rounded-lg mb-2 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gray-500 ${selectedCategory === category._id?.toString()
                ? "bg-black text-white"
                : "hover:bg-gray-100"
                }`}
            >
              <div className="flex justify-between items-center gap-3">
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{category.name}</span>
                <span className="shrink-0 whitespace-nowrap text-sm tabular-nums opacity-60">
                  {category.count} 个Demo
                </span>
              </div>
            </button>
          ))}
        </nav>
      </aside>
      {/* Main Content */}
      <main className="blog-content-gutter min-w-0 flex-1 p-8 h-dvh overflow-y-auto overscroll-contain">
        {overviewPending && !selectedCategory ? (
          <Skeleton className="mb-6 h-7 w-28" />
        ) : (
          <h2 className="text-2xl font-bold mb-6 [overflow-wrap:anywhere]">
            {categories.find((cat) => cat._id?.toString() === selectedCategory)?.name}
          </h2>
        )}
        <div className="blog-card-grid grid grid-cols-2 gap-6 w-full overflow-auto-y">
          {demoFeedback}
          {(overviewPending || loadingDemos) && !demos.length && (
            <>
              <SkeletonStatus>正在加载演示</SkeletonStatus>
              {[0, 1, 2, 3].map((index) => <MediaCardSkeleton key={index} />)}
            </>
          )}
          {demos.map((demo) => (
            <div
              key={demo._id?.toString()}
              className="blog-glass-card relative block border border-gray-200 rounded-lg overflow-hidden hover:shadow-lg transition-shadow motion-reduce:transition-none w-full cursor-pointer"
              onClick={(e) => {
                if (demo._id) handleView(demo._id.toString());
              }}
            >
              {demo.url && (
                <Link href={demo.url} prefetch={false} target="_blank" rel="noopener noreferrer" aria-label={demo.name} title={demo.name} className="absolute inset-0 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gray-500" />
              )}
              <DemoPreview src={demo.gifUrl} title={demo.name} />
              <div className="pointer-events-none p-4 [overflow-wrap:anywhere]">
                <h3 className="font-medium mb-2">{demo.name}</h3>
                <p className="text-sm text-gray-600 mb-2">
                  {demo.description}
                </p>
                <div className="flex flex-wrap gap-2 mt-2">
                  {demo.tags?.map((tag) => (
                    <span
                      key={tag}
                      className="px-2 py-1 bg-gray-100 text-gray-600 rounded-full text-sm"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-3 text-sm text-gray-500 tabular-nums">
                  <span className="flex items-center gap-1">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                    {demo.views || 0}
                  </span>
                  <button
                    type="button"
                    aria-pressed={Boolean(demo._id && likedDemos.has(demo._id.toString()))}
                    aria-label={`点赞 ${demo.name}，共 ${demo.likes || 0} 次`}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (demo._id) handleLike(demo._id.toString());
                    }}
                    className={`pointer-events-auto relative z-10 flex min-h-6 min-w-6 items-center gap-1 rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500 ${
                      demo._id && likedDemos.has(demo._id.toString())
                        ? 'text-red-600' 
                        : 'hover:text-red-600'
                    }`}
                  >
                    <svg className="w-4 h-4" fill={demo._id && likedDemos.has(demo._id.toString()) ? "currentColor" : "none"} stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                    </svg>
                    {demo.likes || 0}
                  </button>
                  <span className={`flex items-center gap-1 ${demo.completed ? 'text-green-600' : 'text-yellow-600'}`}>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    {demo.completed ? "已完成" : "进行中"}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );

  // Mobile layout
  const renderMobileLayout = () => (
    <>
      {showMobileList ? (
        <div className="flex h-dvh flex-col bg-white">
          <div className="sticky top-0 bg-white border-b">
            <div className="px-4 py-1">
              <button
                type="button"
                onClick={() => setShowMobileList(false)}
                className="inline-flex min-h-11 min-w-11 items-center rounded-sm text-sm text-gray-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500"
              >
                返回分类
              </button>
            </div>
            <div className="px-4 pb-3">
              <h2 className="text-xl font-bold [overflow-wrap:anywhere]">
                {categories.find((cat) => cat._id?.toString() === selectedCategory)?.name}
              </h2>
            </div>
          </div>
          <div className="min-h-0 flex-1 p-4 pb-24 space-y-4 overflow-y-auto overscroll-contain">
            {demoFeedback}
            {loadingDemos && (
              <>
                <SkeletonStatus>正在加载演示</SkeletonStatus>
                {[0, 1, 2, 3].map((index) => <MediaCardSkeleton key={index} />)}
              </>
            )}
            {demos.map((demo) => (
              <div
                key={demo._id?.toString()}
                className="blog-glass-card relative block border border-gray-200 rounded-lg overflow-hidden cursor-pointer"
                onClick={(e) => {
                  if (demo._id) handleView(demo._id.toString());
                }}
              >
                {demo.url && (
                  <Link href={demo.url} prefetch={false} target="_blank" rel="noopener noreferrer" aria-label={demo.name} title={demo.name} className="absolute inset-0 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gray-500" />
                )}
                <DemoPreview src={demo.gifUrl} title={demo.name} />
                <div className="pointer-events-none p-4 [overflow-wrap:anywhere]">
                  <h3 className="font-medium mb-2">{demo.name}</h3>
                  <p className="text-sm text-gray-600 mb-2">
                    {demo.description}
                  </p>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {demo.tags?.map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-1 bg-gray-100 text-gray-600 rounded-full text-sm"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-3 text-sm text-gray-500 tabular-nums">
                    <span className="flex items-center gap-1">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                      {demo.views || 0}
                    </span>
                    <button
                      type="button"
                      aria-pressed={Boolean(demo._id && likedDemos.has(demo._id.toString()))}
                      aria-label={`点赞 ${demo.name}，共 ${demo.likes || 0} 次`}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (demo._id) handleLike(demo._id.toString());
                      }}
                      className={`pointer-events-auto relative z-10 flex min-h-6 min-w-6 items-center gap-1 rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500 ${
                        demo._id && likedDemos.has(demo._id.toString())
                          ? 'text-red-600' 
                          : 'hover:text-red-600'
                      }`}
                    >
                      <svg className="w-4 h-4" fill={demo._id && likedDemos.has(demo._id.toString()) ? "currentColor" : "none"} stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                      </svg>
                      {demo.likes || 0}
                    </button>
                    <span className={`flex items-center gap-1 ${demo.completed ? 'text-green-600' : 'text-yellow-600'}`}>
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      {demo.completed ? "已完成" : "进行中"}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="h-dvh overflow-y-auto overscroll-contain p-4 pb-24">
          <h1 className="text-2xl font-bold mb-6">Demos</h1>
          <div className="space-y-2">
            {renderCategoryPlaceholders()}
            {categoryFeedback}
            {categories.map((category) => (
              <button
                key={category._id?.toString()}
                type="button"
                aria-pressed={selectedCategory === category._id?.toString()}
                onClick={() => {
                  setSelectedCategory(category._id?.toString() || null);
                  setShowMobileList(true);
                }}
                className="min-h-11 w-full p-3 rounded-lg border border-gray-200 text-left focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gray-500"
              >
                <div className="flex justify-between items-center gap-3">
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{category.name}</span>
                  <span className="shrink-0 whitespace-nowrap text-sm text-gray-500 tabular-nums">
                    {category.count} 个Demo
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );

  return (
    <div className="min-h-dvh bg-white flex-1">
      {isMobile ? renderMobileLayout() : renderWebLayout()}
    </div>
  );
}
