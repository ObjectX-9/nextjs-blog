'use client'

import { ISocialLink } from "@/app/model/social-link";
import { IWorkExperience } from "@/app/model/work-experience";
import type { ArticleListItem } from "@/app/model/article";
import HomeHeader from "@/components/HomePage/HomeHeader";
import AuthorIntro from "@/components/HomePage/AuthorIntro";
import { ListSection } from "@/components/HomePage/ListSection";
import { Section } from "@/components/HomePage/Section";
import { SocialLinks } from "@/components/HomePage/SocialLinks";
import { WorkExperience } from "@/components/HomePage/WorkExperience";
import { Education } from "@/components/HomePage/Education";
import { WebRunInfo } from '@/components/HomePage/WebRunInfo'
import { WebControlInfo } from '@/components/HomePage/WebControlInfo'
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { HomeArticleRowsSkeleton } from "@/app/HomeLoading";
import { SkeletonStatus } from "@/components/ui/skeleton";
import { calculateDuration } from "@/utils/time";
import { useCallback, useEffect, useRef, useState } from "react";
import { articlesService } from "@/app/business/articles";
import { showMessage } from "@/components/showMessage";
import { socialLinkBusiness } from "@/app/business/social-link";
import { workExperienceBusiness } from "@/app/business/work-experience";
import { useInfiniteScroll } from "@/hooks/useInfiniteScroll";
import { useNearViewport } from "@/hooks/useNearViewport";
import { trackEvent } from "@/lib/analytics";

interface HomePageClientProps {

}

export default function HomePageClient({ }: HomePageClientProps) {
  const [socialLinks, setSocialLinks] = useState<ISocialLink[]>([]);
  const [workExperiences, setWorkExperiences] = useState<IWorkExperience[]>([]);
  const [articles, setArticles] = useState<ArticleListItem[]>([]);
  const [initialArticlesLoading, setInitialArticlesLoading] = useState(true);
  const [initialArticlesFailed, setInitialArticlesFailed] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadMoreFailed, setLoadMoreFailed] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(1);
  const articleRequest = useRef<AbortController | null>(null);
  const { ref: articleListRef, nearViewport: articlesNearViewport } = useNearViewport<HTMLDivElement>();

  const fetchSocialLinks = async (signal: AbortSignal) => {
    try {
      const socialLinks = await socialLinkBusiness.getSharedSocialLinks();
      if (!signal.aborted) setSocialLinks(socialLinks);
    } catch (error) {
      if (!signal.aborted) showMessage("error", '获取社交链接失败:' + error);
    }
  }

  const fetchWorkExperiences = async (signal: AbortSignal) => {
    try {
      const workExperiences = await workExperienceBusiness.getWorkExperiences(signal);
      if (!signal.aborted) setWorkExperiences(workExperiences);
    } catch (error) {
      if (!signal.aborted) showMessage("error", '获取工作经历失败:' + error);
    }
  }

  const fetchArticles = useCallback(async (pageNum = 1, isLoadMore = false) => {
    if (articleRequest.current) return;

    const controller = new AbortController();
    const { signal } = controller;
    articleRequest.current = controller;
    if (isLoadMore) {
      setLoadMoreFailed(false);
      setIsLoadingMore(true);
    } else {
      setInitialArticlesFailed(false);
      setInitialArticlesLoading(true);
    }

    try {
      const response = await articlesService.getPublishedArticleList({ page: pageNum, limit: 20 }, signal);
      if (signal.aborted) return;

      if (isLoadMore) {
        // 追加新数据，但要去重
        setArticles(prev => {
          const existingIds = new Set(prev?.map(article => article._id));
          const newArticles = response.items.filter(
            article => !existingIds?.has(article._id)
          );
          return [...prev, ...newArticles];
        });
      } else {
        // 设置初始数据
        setArticles(response.items);
      }

      setHasMore(response.pagination.hasMore);
      setPage(response.pagination.page);
    } catch (error) {
      if (!signal.aborted) {
        if (isLoadMore) setLoadMoreFailed(true);
        else setInitialArticlesFailed(true);
        console.error('获取文章失败:', error);
      }
    } finally {
      if (articleRequest.current === controller) articleRequest.current = null;
      if (!signal.aborted) {
        if (isLoadMore) setIsLoadingMore(false);
        else setInitialArticlesLoading(false);
      }
    }
  }, []);

  // 加载更多文章
  const loadMoreArticles = useCallback(() => {
    if (!isLoadingMore && hasMore) {
      void fetchArticles(page + 1, true);
    }
  }, [fetchArticles, hasMore, isLoadingMore, page]);

  // 使用 useInfiniteScroll hook
  const { scrollContainerRef, scrollEndRef } = useInfiniteScroll({
    hasMore: hasMore && !loadMoreFailed,
    isLoadingMore: initialArticlesLoading || isLoadingMore,
    loadMore: loadMoreArticles,
    threshold: 100,
    debounceMs: 150,
  });

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    queueMicrotask(() => {
      if (signal.aborted) return;
      void fetchSocialLinks(signal);
      void fetchWorkExperiences(signal);
    });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!articlesNearViewport) return;
    void fetchArticles();
    return () => {
      articleRequest.current?.abort();
      articleRequest.current = null;
    };
  }, [articlesNearViewport, fetchArticles]);

  // 埋点：首页加载完成（单独 useEffect 避免重复）
  useEffect(() => {
    const tracked = sessionStorage.getItem('_home_tracked');
    if (!tracked) {
      trackEvent('home_page_loaded', { category: 'page' });
      sessionStorage.setItem('_home_tracked', '1');
    }
  }, []);



  return (
    <main
      ref={scrollContainerRef}
      className="flex h-dvh w-full box-border flex-col overflow-y-auto custom-scrollbar-thin
 py-8 px-8"
    >
      <HomeHeader />

      <div className="blog-home-column w-full max-w-3xl my-0 mx-auto mt-24">
        <AuthorIntro />
        <div className="blog-home-details max-w-2xl">
          <Section title="社交账号">
            <SocialLinks links={socialLinks} />
          </Section>

          <Section title="运行信息">
            <WebRunInfo />
          </Section>

          <Section title="网站信息">
            <WebControlInfo />
          </Section>

          <Section title="教育经历">
            <Education />
          </Section>
          <Section title="工作经历">
            <WorkExperience
              experiences={workExperiences}
              calculateDuration={calculateDuration}
            />
          </Section>
        </div>
      </div>

      <ListSection
        containerRef={articleListRef}
        title="📚 技术文章"
        titleLink="/articles"
        items={articles}
      />

      {/* 加载更多指示器 */}
      {initialArticlesFailed && (
        <div className="blog-home-column mx-auto mt-4 mb-8 flex w-full max-w-3xl flex-wrap items-center justify-center gap-3 text-sm text-gray-600">
          <p role="alert">技术文章暂时无法加载。</p>
          <button type="button" className="min-h-11 rounded-sm px-2 underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500" onClick={() => void fetchArticles()}>重试</button>
        </div>
      )}
      {!initialArticlesLoading && !initialArticlesFailed && articles.length === 0 && (
        <p role="status" className="mt-4 mb-8 text-center text-sm text-gray-500">暂无技术文章</p>
      )}
      {initialArticlesLoading && (
        <div className="blog-home-column mx-auto mb-8 w-full max-w-3xl">
          <SkeletonStatus>正在加载技术文章</SkeletonStatus>
          <HomeArticleRowsSkeleton />
        </div>
      )}
      {isLoadingMore && (
        <div className="blog-home-column w-full max-w-3xl my-0 mx-auto mt-4 mb-8 flex justify-center">
          <div className="flex items-center space-x-2 text-gray-500">
            <LoadingSpinner className="w-5 h-5" />
            <span role="status">加载更多文章中...</span>
          </div>
        </div>
      )}

      {loadMoreFailed && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-sm text-gray-600">
          <p role="alert">更多文章加载失败。</p>
          <button type="button" className="min-h-11 rounded-sm px-2 underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500" onClick={loadMoreArticles}>重试</button>
        </div>
      )}

      {/* 没有更多内容提示 */}
      {!hasMore && articles.length > 0 && (
        <div className="blog-home-column w-full max-w-3xl my-0 mx-auto mt-4 mb-8 flex justify-center">
          <div role="status" className="text-gray-500 text-sm tabular-nums">
            已显示所有文章 (共 {articles.length} 篇)
          </div>
        </div>
      )}
      <div ref={scrollEndRef} aria-hidden="true" className="h-px shrink-0" />
    </main>
  );
} 
