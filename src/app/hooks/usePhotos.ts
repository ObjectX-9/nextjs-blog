import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { IPhoto, PhotoGridPage } from '@/app/model/photo';
import { ALBUM_PAGE_SIZE, photosBusiness } from '@/app/business/photos';

const EMPTY_PHOTOS: IPhoto[] = [];

interface PhotosState {
    query: string;
    photos: IPhoto[];
    page: number;
    cursor?: Pick<IPhoto, '_id' | 'date'>;
    total: number;
    hasMore: boolean;
    loading: boolean;
    error: boolean;
}

function initialState(query: string): PhotosState {
    return { query, photos: EMPTY_PHOTOS, page: 0, total: 0, hasMore: false, loading: true, error: false };
}

export function usePhotos(query: string) {
    const [state, setState] = useState(() => initialState(query));
    const pending = useRef<AbortController | null>(null);
    const paginationProgress = useRef({ query, page: 0 });
    const loadedIds = useRef(new Set<string>());
    const current = state.query === query ? state : initialState(query);

    const fetchPage = useCallback(async (page: number, cursor?: PhotosState['cursor'], cached?: PhotoGridPage) => {
        const progress = paginationProgress.current;
        if (pending.current || progress.query !== query || (page > 1 && page !== progress.page + 1)) return;

        const controller = new AbortController();
        pending.current = controller;
        const firstPage = page === 1;
        if (!cached) {
            setState((previous) => firstPage
                ? initialState(query)
                : { ...previous, loading: true, error: false });
        }

        try {
            const { items, pagination } = cached ?? await photosBusiness.getPhotoGrid(page, ALBUM_PAGE_SIZE, query, controller.signal, cursor);
            if (controller.signal.aborted) return;

            // Reject stale scroll or preview callbacks before React commits the new page.
            progress.page = page;
            const ids = loadedIds.current;
            if (firstPage) ids.clear();
            const newPhotos = items.filter(({ _id }) => {
                if (!_id) return true;
                if (ids.has(_id)) return false;
                ids.add(_id);
                return true;
            });

            setState((previous) => {
                const photos = firstPage ? newPhotos
                    : newPhotos.length ? [...previous.photos, ...newPhotos] : previous.photos;
                return {
                    query,
                    photos,
                    page,
                    cursor: items[items.length - 1],
                    total: pagination.total ?? Math.max(previous.total, photos.length),
                    hasMore: items.length > 0 && pagination.hasMore,
                    loading: false,
                    error: false,
                };
            });
        } catch {
            if (!controller.signal.aborted) {
                setState((previous) => ({ ...previous, loading: false, error: true }));
            }
        } finally {
            if (pending.current === controller) pending.current = null;
        }
    }, [query]);

    useLayoutEffect(() => {
        let active = true;
        paginationProgress.current = { query, page: 0 };
        const cached = photosBusiness.peekPhotoGrid(ALBUM_PAGE_SIZE, query);
        if (cached) void fetchPage(1, undefined, cached);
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
    }, [fetchPage, query]);

    const refetch = useCallback(() => fetchPage(1), [fetchPage]);
    const loadMore = useCallback(() => {
        if (!current.loading && current.hasMore) void fetchPage(current.page + 1, current.cursor);
    }, [current.hasMore, current.loading, current.page, current.cursor, fetchPage]);

    return {
        photos: current.photos,
        total: current.total,
        hasMore: current.hasMore,
        loading: current.page === 0 && current.loading,
        error: current.page === 0 && current.error,
        loadingMore: current.page > 0 && current.loading,
        moreError: current.page > 0 && current.error,
        refetch,
        loadMore,
    };
}
