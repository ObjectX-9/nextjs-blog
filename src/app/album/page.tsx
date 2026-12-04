"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { ImageOff, Search, X } from "lucide-react";
import { usePhotos } from "@/app/hooks/usePhotos";
import type { IPhoto } from "@/app/model/photo";
import ShareButton from "@/components/ShareButton";
import ErrorMessage from "./components/ErrorMessage";
import LoadingSkeleton from "./components/LoadingSkeleton";
import PhotoGrid from "./components/PhotoGrid";

const CustomLightbox = dynamic(() => import("./components/CustomLightbox"), { ssr: false });
const actionClass = "min-h-11 rounded-lg border border-stone-300 bg-white px-4 text-sm font-medium text-stone-800 hover:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-800";
let previewPreloaded = false;

function preloadPreview() {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (previewPreloaded || connection?.saveData || connection?.effectiveType?.endsWith("2g")) return;

  previewPreloaded = true;
  void import("./components/CustomLightbox").catch(() => { previewPreloaded = false; });
}

export default function Album() {
  const mainRef = useRef<HTMLElement>(null);
  const photoGridRef = useRef<HTMLDivElement>(null);
  const restorePhotoFocus = useRef<number | null>(null);
  const moreRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [keyword, setKeyword] = useState("");
  const [composing, setComposing] = useState(false);
  const [hasScrolled, setHasScrolled] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [pendingNextIndex, setPendingNextIndex] = useState<number | null>(null);
  const [previewOrigin, setPreviewOrigin] = useState<{ photos: IPhoto[]; index: number; thumbnailSrc?: string } | null>(null);
  const { photos, total, hasMore, loading, error, loadingMore, moreError, refetch, loadMore } = usePhotos(keyword);
  const gridPhotos = previewOrigin?.photos ?? photos;
  const gridPhotosRef = useRef(gridPhotos);
  const viewerOpen = selectedIndex !== null;
  const atViewerEnd = viewerOpen && selectedIndex === photos.length - 1;

  useLayoutEffect(() => {
    gridPhotosRef.current = gridPhotos;
  }, [gridPhotos]);

  const openPhoto = useCallback((index: number, thumbnailSrc?: string) => {
    setPreviewOrigin({ photos: gridPhotosRef.current, index, thumbnailSrc });
    setSelectedIndex(index);
  }, []);
  const closePhoto = useCallback(() => {
    setSelectedIndex(null);
    setPendingNextIndex(null);
    setPreviewOrigin(null);
  }, []);
  const dismissPreview = useCallback(() => {
    restorePhotoFocus.current = previewOrigin?.index ?? null;
    closePhoto();
  }, [closePhoto, previewOrigin]);

  useLayoutEffect(() => {
    const index = restorePhotoFocus.current;
    if (viewerOpen || index === null) return;

    restorePhotoFocus.current = null;
    photoGridRef.current?.querySelector<HTMLButtonElement>(`button[data-photo-index="${index}"]`)
      ?.focus({ preventScroll: true });
  }, [viewerOpen]);

  const changePreviewIndex = useCallback((index: number) => {
    setPendingNextIndex(null);
    setSelectedIndex(index);
  }, []);

  const searchTerm = query.trim();
  const searchPending = searchTerm !== keyword;
  const canLoadMore = !composing && !searchPending;
  const requestMore = useCallback(() => {
    if (canLoadMore) loadMore();
  }, [canLoadMore, loadMore]);
  const requestNextPhoto = useCallback(() => {
    if (!atViewerEnd || !hasMore || !canLoadMore) return;

    setPendingNextIndex(photos.length);
    if (!loadingMore) requestMore();
  }, [atViewerEnd, hasMore, canLoadMore, loadingMore, photos.length, requestMore]);

  useLayoutEffect(() => {
    if (pendingNextIndex === null || !canLoadMore) return;

    if (pendingNextIndex < photos.length) changePreviewIndex(pendingNextIndex);
    else if (!hasMore) setPendingNextIndex(null);
  }, [pendingNextIndex, canLoadMore, photos.length, hasMore, changePreviewIndex]);

  useEffect(() => {
    if (composing || !searchPending) return;
    const timer = window.setTimeout(() => {
      mainRef.current?.scrollTo({ top: 0 });
      setHasScrolled(false);
      closePhoto();
      setKeyword(searchTerm);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [closePhoto, composing, searchPending, searchTerm]);

  useEffect(() => {
    const root = mainRef.current;
    const target = moreRef.current;
    if (!root || !target || !hasScrolled || viewerOpen || !canLoadMore || !hasMore || loadingMore || moreError) return;
    if (typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) requestMore();
    }, { root, rootMargin: "0px 0px 160px" });
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasScrolled, viewerOpen, canLoadMore, hasMore, loadingMore, moreError, requestMore]);

  useEffect(() => {
    if (atViewerEnd && hasMore && !loadingMore && !moreError) requestMore();
  }, [atViewerEnd, hasMore, loadingMore, moreError, requestMore]);

  return (
    <main
      ref={mainRef}
      onScroll={(event) => {
        if (!hasScrolled && canLoadMore && event.currentTarget.scrollTop > 0) setHasScrolled(true);
      }}
      className="h-dvh w-full overflow-y-auto bg-stone-50 px-3 pb-16 pt-4 text-stone-900 sm:px-6 sm:pt-5 lg:px-9"
    >
      <div className="mx-auto max-w-[1920px]">
        <header className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 border-b border-stone-200 pb-3 sm:mb-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,16rem)_auto]">
          <div className="col-span-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 sm:col-span-1">
            <h1 className="text-xl font-semibold tracking-[-0.03em] sm:text-2xl">生活相册</h1>
            <p className="text-sm tabular-nums text-stone-600" aria-live="polite">
              {searchPending ? "正在搜索照片" : loading ? "正在加载照片" : error ? "照片加载失败" : keyword
                ? `找到 ${total} 张照片`
                : `共 ${total} 张照片`}
            </p>
          </div>
          <div role="search" aria-label="搜索相册" className="relative min-w-0">
            <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-500" />
            <input
              type="search"
              aria-label="搜索标题或地点"
              aria-busy={searchPending || loading}
              placeholder="搜索标题或地点"
              value={query}
              maxLength={200}
              onChange={(event) => setQuery(event.target.value)}
              onCompositionStart={() => setComposing(true)}
              onCompositionEnd={(event) => {
                setQuery(event.currentTarget.value);
                setComposing(false);
              }}
              className="h-11 w-full rounded-lg border border-stone-300 bg-white pl-9 pr-11 text-base outline-none placeholder:text-stone-500 focus:border-stone-700 sm:h-9 sm:pr-9 sm:text-sm [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                aria-label="清除搜索"
                onClick={(event) => {
                  event.currentTarget.parentElement?.querySelector("input")?.focus();
                  setQuery("");
                }}
                className="absolute right-0 top-0 grid size-11 place-items-center rounded-lg text-stone-600 hover:text-stone-900 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-stone-800 sm:size-9"
              >
                <X size={16} aria-hidden="true" />
              </button>
            )}
          </div>
          <ShareButton title="生活相册" />
        </header>

        {loading ? (
          <LoadingSkeleton />
        ) : error ? (
          <ErrorMessage onRetry={refetch} />
        ) : photos.length ? (
          <>
            <PhotoGrid photos={gridPhotos} gridRef={photoGridRef} onPhotoClick={openPhoto} onPreviewIntent={preloadPreview} />
            {hasMore && (
              <div ref={moreRef} className="mt-8 grid justify-items-center gap-2">
                {moreError && <p role="alert" className="text-sm text-stone-700">更多照片加载失败。</p>}
                <button
                  type="button"
                  onClick={requestMore}
                  disabled={loadingMore || !canLoadMore}
                  className={`${actionClass} disabled:opacity-60`}
                >
                  {loadingMore ? "正在加载更多照片…" : moreError ? "重试加载" : "加载更多照片"}
                </button>
              </div>
            )}
          </>
        ) : (
          <div role="status" className="grid justify-items-center gap-3 py-24 text-center text-stone-600">
            <ImageOff size={26} strokeWidth={1.5} aria-hidden="true" />
            <p className="text-sm">{keyword ? "没有找到匹配的照片" : "相册暂时没有照片"}</p>
          </div>
        )}
      </div>

      {selectedIndex !== null && (
        <CustomLightbox
          photos={photos}
          total={total}
          currentIndex={selectedIndex}
          photoGridRef={photoGridRef}
          thumbnailSrc={selectedIndex === previewOrigin?.index ? previewOrigin?.thumbnailSrc : undefined}
          isOpen
          onClose={dismissPreview}
          onIndexChange={changePreviewIndex}
          onNextPage={requestNextPhoto}
          moreStatus={atViewerEnd && hasMore && canLoadMore ? (moreError ? "error" : "loading") : null}
          onRetryMore={requestMore}
        />
      )}
    </main>
  );
}
