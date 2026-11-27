import { useEffect, useRef } from 'react';

interface UseInfiniteScrollProps {
    /**
     * 是否还有更多
     */
    hasMore: boolean;
    /**
     * 是否正在加载更多
     */
    isLoadingMore: boolean;
    /**
     * 加载更多
     */
    loadMore: () => void;
    /**
     * 触发加载的阈值
     */
    threshold?: number;
    /**
     * 滚动位置检查的最长等待时间
     */
    debounceMs?: number;
}

export const useInfiniteScroll = ({
    hasMore,
    isLoadingMore,
    loadMore,
    threshold = 100,
    debounceMs = 150,
}: UseInfiniteScrollProps) => {
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const scrollEndRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const scrollContainer = scrollContainerRef.current;
        if (!scrollContainer || !hasMore || isLoadingMore) return;

        const scrollEnd = scrollEndRef.current;
        if (scrollEnd && typeof IntersectionObserver !== 'undefined') {
            let active = true;
            const observer = new IntersectionObserver(([entry]) => {
                if (active && entry.isIntersecting) loadMore();
            }, { root: scrollContainer, rootMargin: `0px 0px ${threshold}px` });
            observer.observe(scrollEnd);
            return () => {
                active = false;
                observer.disconnect();
            };
        }

        let scrollCheck: ReturnType<typeof setTimeout> | undefined;
        const handleScroll = () => {
            if (scrollCheck !== undefined) return;
            scrollCheck = setTimeout(() => {
                scrollCheck = undefined;
                const { scrollTop, scrollHeight, clientHeight } = scrollContainer;
                if (scrollTop + clientHeight >= scrollHeight - threshold) loadMore();
            }, debounceMs);
        };

        scrollContainer.addEventListener("scroll", handleScroll, { passive: true });
        const fillViewport = setTimeout(() => {
            if (scrollContainer.clientHeight > 0 && scrollContainer.scrollHeight <= scrollContainer.clientHeight) {
                loadMore();
            }
        }, 100);

        return () => {
            clearTimeout(fillViewport);
            clearTimeout(scrollCheck);
            scrollContainer.removeEventListener("scroll", handleScroll);
        };
    }, [debounceMs, hasMore, isLoadingMore, loadMore, threshold]);

    return { scrollContainerRef, scrollEndRef };
}; 
