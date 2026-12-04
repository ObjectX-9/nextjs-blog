"use client";

import { useState, useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { IBookmark } from "../model/bookmark";
import { bookmarksBusiness } from "@/app/business/bookmarks";

interface SearchBoxProps {
    onSearchResults: (results: IBookmark[], isSearching: boolean, query: string) => void;
    placeholder?: string;
    initialQuery?: string;
}

export function SearchBox({ onSearchResults, placeholder = "搜索书签...", initialQuery = "" }: SearchBoxProps) {
    const [query, setQuery] = useState(initialQuery);
    const [isSearching, setIsSearching] = useState(false);
    const [searchFailed, setSearchFailed] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);
    const searchTimeoutRef = useRef<NodeJS.Timeout>();
    const pendingSearch = useRef<AbortController>();
    const composing = useRef(false);

    // 防抖搜索函数
    const performSearch = useCallback(async (searchQuery: string) => {
        const controller = new AbortController();
        pendingSearch.current = controller;
        setIsSearching(true);
        setSearchFailed(false);

        try {
            const results = await bookmarksBusiness.searchBookmarks(searchQuery, controller.signal);
            if (!controller.signal.aborted) onSearchResults(results, true, searchQuery);
        } catch (error) {
            if (controller.signal.aborted) return;
            console.error("Search error:", error);
            setSearchFailed(true);
        } finally {
            if (pendingSearch.current === controller) {
                pendingSearch.current = undefined;
                setIsSearching(false);
            }
        }
    }, [onSearchResults]);

    const cancelSearch = useCallback(() => {
        clearTimeout(searchTimeoutRef.current);
        pendingSearch.current?.abort();
        pendingSearch.current = undefined;
    }, []);

    // 处理输入变化
    const updateQuery = useCallback((value: string) => {
        cancelSearch();
        setQuery(value);
        setIsSearching(false);
        setSearchFailed(false);

        if (composing.current) return;

        if (!value.trim()) {
            onSearchResults([], false, "");
            return;
        }

        // 设置新的搜索计时器（防抖 300ms）
        searchTimeoutRef.current = setTimeout(() => {
            performSearch(value.trim());
        }, 300);
    }, [cancelSearch, onSearchResults, performSearch]);

    // 清除搜索
    const clearSearch = useCallback(() => {
        composing.current = false;
        updateQuery("");
        inputRef.current?.focus();
    }, [updateQuery]);

    // 组件卸载时清理计时器
    useEffect(() => cancelSearch, [cancelSearch]);

    useLayoutEffect(() => {
        inputRef.current?.focus({ preventScroll: true });
    }, []);

    return (
        <div className="relative w-full max-w-md">
            <div className="relative">
                <input
                    ref={inputRef}
                    type="text"
                    aria-label="搜索书签"
                    aria-busy={isSearching}
                    value={query}
                    onChange={(event) => updateQuery(event.currentTarget.value)}
                    onCompositionStart={() => {
                        composing.current = true;
                        cancelSearch();
                        setIsSearching(false);
                    }}
                    onCompositionEnd={(event) => {
                        composing.current = false;
                        updateQuery(event.currentTarget.value);
                    }}
                    placeholder={placeholder}
                    className="min-h-11 w-full px-4 py-2 pl-10 pr-20 text-base lg:text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-600 focus:border-transparent"
                />

                {/* 搜索图标 */}
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <svg
                        className="h-4 w-4 text-gray-800"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                    >
                        <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                        />
                    </svg>
                </div>

                {/* 清除按钮 */}
                {query && (
                    <button
                        type="button"
                        aria-label="清除搜索"
                        onClick={clearSearch}
                        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-gray-500 hover:text-gray-700 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gray-500"
                    >
                        <svg
                            className="h-4 w-4"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M6 18L18 6M6 6l12 12"
                            />
                        </svg>
                    </button>
                )}

                {/* 加载指示器 */}
                {isSearching && (
                    <div role="status" aria-label="正在搜索书签" className="pointer-events-none absolute inset-y-0 right-12 flex items-center">
                        <div aria-hidden="true" className="motion-safe:animate-spin rounded-full h-4 w-4 border-b-2 border-gray-500"></div>
                    </div>
                )}
            </div>
            {searchFailed && (
                <p role="alert" className="mt-2 flex flex-wrap items-center gap-2 text-sm text-red-600">
                    搜索暂时失败
                    <button
                        type="button"
                        className="min-h-6 rounded-sm underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
                        onClick={() => {
                            cancelSearch();
                            inputRef.current?.focus();
                            void performSearch(query.trim());
                        }}
                    >
                        重试
                    </button>
                </p>
            )}
        </div>
    );
} 
