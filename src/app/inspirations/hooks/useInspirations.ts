import { useState, useEffect, useLayoutEffect, useCallback, useRef } from 'react';
import { showMessage } from "@/components/showMessage";
import type { IInspiration, InspirationFeedPage } from "@/app/model/inspiration";
import { inspirationsBusiness } from "@/app/business/inspirations";
import { useLocalCache } from "@/app/hooks/useLocalCache";

const CACHE_KEYS = {
    LIKED_INSPIRATIONS: 'likedInspirations',
};

export const useInspirations = () => {
    const [inspirations, setInspirations] = useState<IInspiration[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const [hasMore, setHasMore] = useState(false);
    const [page, setPage] = useState(0);
    const pending = useRef<AbortController | null>(null);
    const [likedInspirations, setLikedInspirations] = useState<Set<string>>(new Set());
    const likedIds = useRef(likedInspirations);
    const pendingLikes = useRef(new Set<string>());
    const [error, setError] = useState<string | null>(null);

    const { getFromCache, setCache } = useLocalCache();

    // 初始化点赞状态
    useEffect(() => {
        const storedLikedInspirations = getFromCache<string[]>(CACHE_KEYS.LIKED_INSPIRATIONS) || [];
        if (storedLikedInspirations.length > 0) {
            const storedIds = new Set(storedLikedInspirations);
            likedIds.current = storedIds;
            setLikedInspirations(storedIds);
        }
    }, [getFromCache]);

    const fetchPage = useCallback(async (nextPage: number, cached?: InspirationFeedPage) => {
        if (pending.current) return;

        const controller = new AbortController();
        const { signal } = controller;
        pending.current = controller;
        const firstPage = nextPage === 1;
        if (firstPage) setIsLoading(true);
        else setIsLoadingMore(true);
        setError(null);

        try {
            const result = cached ?? await inspirationsBusiness.getFeedPage(nextPage, signal);
            if (signal.aborted) return;

            setInspirations((previous) => {
                if (firstPage) return result.data;
                const existingIds = new Set(previous.map((item) => item._id));
                return [...previous, ...result.data.filter((item) => !item._id || !existingIds.has(item._id))];
            });
            setPage(nextPage);
            setHasMore(result.hasMore);
        } catch (error) {
            if (signal.aborted) return;
            console.error("Failed to fetch inspirations:", error);
            setError(firstPage ? "加载灵感笔记失败，请稍后重试" : "加载更多失败，请稍后重试");
            setHasMore(false);
        } finally {
            if (pending.current === controller) pending.current = null;
            if (!signal.aborted) {
                if (firstPage) setIsLoading(false);
                else setIsLoadingMore(false);
            }
        }
    }, []);

    useLayoutEffect(() => {
        let active = true;
        const cached = inspirationsBusiness.peekFirstFeedPage();
        if (cached) void fetchPage(1, cached);
        else {
            queueMicrotask(() => {
                if (active) void fetchPage(1);
            });
        }
        return () => {
            active = false;
            pending.current?.abort();
            pending.current = null;
        };
    }, [fetchPage]);

    const loadMoreInspirations = useCallback(() => {
        if (page > 0 && hasMore) void fetchPage(page + 1);
    }, [fetchPage, hasMore, page]);

    const handleLike = useCallback(
        async (inspirationId: string) => {
            if (!inspirationId || likedIds.current.has(inspirationId) || pendingLikes.current.has(inspirationId)) return;
            pendingLikes.current.add(inspirationId);

            try {
                const response = await inspirationsBusiness.updateInspirationStats(inspirationId, "like");

                if (response) {
                    const updatedLikedInspirations = new Set(likedIds.current).add(inspirationId);
                    likedIds.current = updatedLikedInspirations;
                    setLikedInspirations(updatedLikedInspirations);

                    const likedArray = Array.from(updatedLikedInspirations);
                    setCache(CACHE_KEYS.LIKED_INSPIRATIONS, likedArray);

                    setInspirations((prevInspirations) =>
                        prevInspirations.map((inspiration) =>
                            inspiration._id === inspirationId
                                ? { ...inspiration, likes: (inspiration.likes || 0) + 1 }
                                : inspiration
                        )
                    );
                    showMessage("success", "点赞成功");
                }
            } catch (error) {
                console.error("Failed to like inspiration:", error);
                showMessage("error", "点赞失败，请稍后重试");
            } finally {
                pendingLikes.current.delete(inspirationId);
            }
        },
        [setCache]
    );

    const handleView = useCallback(
        async (inspirationId: string) => {
            try {
                const response = await inspirationsBusiness.updateInspirationStats(inspirationId, "view");

                if (response) {
                    setInspirations((prevInspirations) =>
                        prevInspirations.map((inspiration) =>
                            inspiration._id === inspirationId
                                ? { ...inspiration, views: (inspiration.views || 0) + 1 }
                                : inspiration
                        )
                    );
                }
            } catch (error) {
                console.error("Failed to record view:", error);
            }
        },
        []
    );

    const hasLiked = useCallback(
        (inspirationId: string) => likedInspirations.has(inspirationId),
        [likedInspirations]
    );

    const retry = useCallback(() => {
        void fetchPage(page + 1);
    }, [fetchPage, page]);

    return {
        inspirations,
        isLoading,
        isLoadingMore,
        hasMore,
        error,
        loadMoreInspirations,
        handleLike,
        handleView,
        hasLiked,
        retry,
    };
}; 
