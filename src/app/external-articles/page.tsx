'use client';

import { useState, useEffect, useMemo } from 'react';
import type { IExternalArticle, ExternalArticleCountByCategory } from '@/app/model/external-article';
import { externalArticlesService } from '@/app/business/external-articles';
import { externalArticleCategoriesService } from '@/app/business/external-article-categories';
import WebLayout from './components/WebLayout';
import MobileLayout from './components/MobileLayout';
import { useDeviceDetection } from '@/hooks/useDeviceDetection';

const EMPTY_ARTICLES: IExternalArticle[] = [];
const MOBILE_BREAKPOINT = 1024;

export default function ExternalArticlesPage() {
    const isMobile = useDeviceDetection(MOBILE_BREAKPOINT);
    const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
    const [categories, setCategories] = useState<ExternalArticleCountByCategory[]>([]);
    const [articlesByCategory, setArticlesByCategory] = useState(() => new Map<string, IExternalArticle[]>());
    const [showMobileList, setShowMobileList] = useState(false);
    const [loading, setLoading] = useState(true);
    const [overviewFailed, setOverviewFailed] = useState(false);
    const [loadingCategory, setLoadingCategory] = useState<string | null>(null);
    const [failedCategory, setFailedCategory] = useState<string | null>(null);
    const categoryNames = useMemo(() => new Map(
        categories.map(({ categoryId, categoryName }) => [categoryId, categoryName]),
    ), [categories]);

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        queueMicrotask(() => {
            if (signal.aborted) return;
            const startsOnMobile = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 0.02}px)`).matches;
            const initialData = startsOnMobile
                ? externalArticleCategoriesService.getCategoriesWithCount(signal).then(categories => ({ categories, articles: null }))
                : externalArticleCategoriesService.getOverview(signal);

            initialData
                .then(({ categories, articles }) => {
                    if (signal.aborted) return;
                    setCategories(categories);
                    const first = categories[0]?.categoryId;
                    if (first && articles) {
                        setArticlesByCategory((previous) => new Map(previous).set(first, articles));
                    }
                    setSelectedCategory((previous) => previous ?? first ?? null);
                })
                .catch((error) => {
                    if (!signal.aborted) {
                        console.error('获取外部文章分类失败:', error);
                        setOverviewFailed(true);
                    }
                })
                .finally(() => {
                    if (!signal.aborted) setLoading(false);
                });
        });

        return () => controller.abort();
    }, []);

    const categoryArticles = selectedCategory ? articlesByCategory.get(selectedCategory) : undefined;
    const articles = categoryArticles ?? EMPTY_ARTICLES;
    const listLoading = selectedCategory !== null && categoryArticles === undefined
        && (loadingCategory === selectedCategory || failedCategory !== selectedCategory);
    const loadError = failedCategory !== null && failedCategory === selectedCategory
        ? '文章暂时无法加载，请稍后刷新重试。' : undefined;
    const showArticles = !isMobile || showMobileList;
    useEffect(() => {
        if (!showArticles || !selectedCategory || categoryArticles !== undefined) return;

        const controller = new AbortController();
        setLoadingCategory(selectedCategory);
        setFailedCategory(null);
        externalArticlesService.getExternalArticleItems({
            categoryId: selectedCategory,
            page: 1,
            limit: 100,
            sortBy: 'latest',
        }, controller.signal)
            .then(({ items }) => {
                if (!controller.signal.aborted) {
                    setArticlesByCategory((previous) => new Map(previous).set(selectedCategory, items));
                }
            })
            .catch((error) => {
                if (controller.signal.aborted) return;
                console.error('获取外部文章失败:', error);
                setFailedCategory(selectedCategory);
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoadingCategory(null);
            });

        return () => controller.abort();
    }, [showArticles, selectedCategory, categoryArticles]);

    // 获取分类名称
    const getCategoryName = (categoryId: string) => categoryNames.get(categoryId) || '未知分类';

    if (!loading && overviewFailed) {
        return (
            <div role="alert" className="flex h-dvh min-w-0 flex-1 items-center justify-center bg-white px-4 text-center text-gray-500">
                文章分类暂时无法加载，请稍后刷新重试。
            </div>
        );
    }

    return (
        <div className="min-h-dvh bg-white flex-1">
            {isMobile ? (
                <MobileLayout
                    categories={categories}
                    articles={articles}
                    selectedCategory={selectedCategory}
                    loading={loading || listLoading}
                    loadError={loadError}
                    showMobileList={showMobileList}
                    onCategorySelect={setSelectedCategory}
                    onShowMobileList={setShowMobileList}
                    getCategoryName={getCategoryName}
                />
            ) : (
                <WebLayout
                    categories={categories}
                    articles={articles}
                    selectedCategory={selectedCategory}
                    loading={loading}
                    listLoading={listLoading}
                    loadError={loadError}
                    onCategorySelect={setSelectedCategory}
                    getCategoryName={getCategoryName}
                />
            )}
        </div>
    );
}
