"use client";

import ReadingSkeleton from "@/components/ReadingSkeleton";
import { useState, useEffect, useMemo, useRef } from "react";
import { isAxiosError } from "axios";
import type { Article } from "@/app/model/article";
import "@/styles/markdown.css";
import { useRouter } from "next/navigation";
import { useSiteStore } from "@/store/site";
import { useShallow } from "zustand/react/shallow";
import Image from "next/image";
import { useLocalCache } from "@/app/hooks/useLocalCache";
import { articlesService } from "@/app/business/articles";
import { verifyService } from "@/app/business/verify";
import { scrollToHeading } from "@/utils/heading-utils";
import GiscusComments from "@/components/GiscusComments";
import ShareButton from "@/components/ShareButton";
import MarkdownRenderer, { preloadMarkdownRenderer } from "@/components/customMdRender/LazyMarkdownRenderer";

// 缓存键常量
const CACHE_KEYS = {
  LAST_CATEGORY: 'lastCategory',
  ARTICLE_VERIFICATION: 'article_verification'
};

interface VerificationState {
  verified: boolean;
  expireTime: number;
}

type ArticleReaderProps =
  | { id: string; note?: never }
  | { id?: never; note: Pick<Article, "title" | "summary" | "content"> & { backHref: string; backLabel: string } };

export default function ArticleReader({ id, note }: ArticleReaderProps) {
  const [fetchedArticle, setArticle] = useState<Article | null>(null);
  const [loading, setLoading] = useState(!note);
  const [articleFailed, setArticleFailed] = useState(false);
  const article = note ?? fetchedArticle;
  const [showToc, setShowToc] = useState(true);
  const [showSidebar, setShowSidebar] = useState(false);
  const scrollState = useRef({ top: 0, headerVisible: true });
  const [isHeaderVisible, setIsHeaderVisible] = useState(true);
  const [isMobileView, setIsMobileView] = useState(false);
  const router = useRouter();

  // 验证码相关状态
  const [verificationCode, setVerificationCode] = useState("");
  const [isVerified, setIsVerified] = useState(false);
  const [showVerification, setShowVerification] = useState(false);
  const [verificationError, setVerificationError] = useState("");

  // 站点配置
  const site = useSiteStore(useShallow(({ site }) => site && ({
    isOpenVerifyArticle: site.isOpenVerifyArticle,
    wechatGroup: site.wechatGroup,
    wechatGroupName: site.wechatGroupName,
    wechatKeyword: site.wechatKeyword,
    isOpenGiscus: site.isOpenGiscus,
    giscusRepo: site.giscusRepo,
    giscusRepoId: site.giscusRepoId,
    giscusCategory: site.giscusCategory,
    giscusCategoryId: site.giscusCategoryId,
  })));
  const { getFromCache, setCache, clearCache } = useLocalCache();

  const content = article?.content;
  const shareDescription = note?.summary || content?.slice(0, 100);
  const headings = useMemo(() => content?.split("\n")
    .filter((line) => line.startsWith("#"))
    .map((heading) => ({
      level: heading.match(/^#+/)?.[0].length || 1,
      text: heading.replace(/^#+\s+/, ""),
    })) ?? [], [content]);

  // 检测移动端视图
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 768px)");
    const checkMobileView = () => {
      setIsMobileView(!desktop.matches);
    };
    checkMobileView();
    desktop.addEventListener("change", checkMobileView);
    return () => desktop.removeEventListener("change", checkMobileView);
  }, []);

  useEffect(() => {
    if (!id) return;

    const controller = new AbortController();
    const { signal } = controller;
    let viewTimer: ReturnType<typeof setTimeout> | undefined;
    queueMicrotask(() => {
      if (signal.aborted) return;
      setLoading(true);
      setArticleFailed(false);
      setArticle(null);
      scrollState.current = { top: 0, headerVisible: true };
      setIsHeaderVisible(true);
      preloadMarkdownRenderer();

      articlesService.getArticle(id, signal)
        .then((articleData) => {
          if (signal.aborted) return;
          setArticle(articleData);

          viewTimer = setTimeout(() => {
            void articlesService.updateArticleViews(id).catch((error) => console.error("记录文章浏览量失败:", error));
          }, 500);
        })
        .catch((error) => {
          if (!signal.aborted) {
            console.error("获取文章失败:", error);
            setArticleFailed(!isAxiosError(error) || error.response?.status !== 404);
          }
        })
        .finally(() => {
          if (!signal.aborted) setLoading(false);
        });
    });

    return () => {
      clearTimeout(viewTimer);
      controller.abort();
    };
  }, [id]);

  const handleBack = () => {
    if (note) router.push(note.backHref);
    else router.back();
  };

  const handleReturnToList = () => {
    if (note) {
      router.push(note.backHref);
      return;
    }
    const lastCategory = getFromCache<string>(CACHE_KEYS.LAST_CATEGORY);
    router.push(`/articles${lastCategory ? `?category=${lastCategory}` : ""}`);
  };

  // 验证码相关状态
  useEffect(() => {
    const checkVerification = () => {
      // 如果未开启验证，直接设置为已验证状态
      if (!site?.isOpenVerifyArticle) {
        setIsVerified(true);
        setShowVerification(false);
        return;
      }

      const storedVerification = getFromCache<VerificationState>(CACHE_KEYS.ARTICLE_VERIFICATION);
      if (storedVerification) {
        const verification: VerificationState = storedVerification;
        if (verification.expireTime > Date.now()) {
          setIsVerified(true);
          setShowVerification(false);
          return;
        } else {
          clearCache(CACHE_KEYS.ARTICLE_VERIFICATION);
        }
      }
      setShowVerification(true);
    };

    checkVerification();
  }, [site?.isOpenVerifyArticle]);

  // 验证码校验
  const handleVerification = async () => {
    if (!verificationCode) {
      setVerificationError("请输入验证码");
      return;
    }

    try {
      // 先获取可用的验证码并检查输入的验证码是否匹配
      const availableResult = await verifyService.getAvailableCaptcha();

      if (!availableResult.success || !availableResult.captcha) {
        setVerificationError("当前没有可用的验证码，请联系管理员");
        return;
      }

      // 检查验证码是否匹配
      if (availableResult.captcha.code !== verificationCode) {
        setVerificationError("验证码不正确，请重新输入");
        return;
      }

      // 检查验证码状态
      if (availableResult.captcha.isActivated) {
        setVerificationError("验证码已被使用或已激活，请获取新的验证码");
        return;
      }

      // 验证验证码（这会激活验证码并返回过期时间）
      const verifyResult = await verifyService.verifyCaptcha(availableResult.captcha._id!);

      if (!verifyResult.success) {
        setVerificationError("验证码状态更新失败，请重试");
        return;
      }

      setIsVerified(true);
      setShowVerification(false);
      setVerificationError("");
      setVerificationCode("");

      // 存储验证状态
      const verification: VerificationState = {
        verified: true,
        expireTime: verifyResult.expireTime,
      };
      setCache(CACHE_KEYS.ARTICLE_VERIFICATION, verification);
    } catch (error) {
      console.error("验证过程出错:", error);
      setVerificationError("验证过程出错，请稍后重试");
    }
  };

  const renderVerificationModal = () => {
    // 如果未开启验证或已验证，不显示验证模态框
    if (!site?.isOpenVerifyArticle || !showVerification) return null;

    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-lg w-[400px] max-w-[calc(100vw-2rem)] max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain relative [overflow-wrap:anywhere]">
          {/* 关闭按钮 */}
          <button
            onClick={handleBack}
            aria-label={note?.backLabel ?? "返回上一页"}
            className="absolute right-2 top-2 grid size-11 place-items-center rounded-md text-gray-500 hover:text-gray-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500"
          >
            <svg
              className="w-6 h-6"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>

          <div className="px-6 pb-6 pt-14 sm:px-8 sm:pb-8">
            {/* 标题部分 */}
            <div className="text-center mb-6">
              <h2 className="text-lg font-normal mb-2">
                扫码关注公众号：
                <span className="text-black">{site?.wechatGroupName}</span>
              </h2>
              <p className="text-base mb-1">
                发送:{" "}
                <span className="text-black">《{site?.wechatKeyword}》</span>
              </p>
              <p className="text-base">即可解锁本站全部文章</p>
            </div>

            {/* 二维码部分 */}
            <div className="bg-gray-50 p-4 rounded-lg mb-6">
              {site && site.wechatGroup ? (
                <div className="relative w-[200px] max-w-full aspect-square mx-auto">
                  <Image
                    src={site.wechatGroup}
                    alt="微信群二维码"
                    fill
                    sizes="200px"
                    className="object-contain"
                    priority={true}
                    unoptimized={true}
                  />
                </div>
              ) : (
                <div className="w-[200px] max-w-full aspect-square mx-auto flex items-center justify-center text-gray-400">
                  加载中...
                </div>
              )}
            </div>

            {/* 验证码输入部分 */}
            <form className="flex gap-2" onSubmit={(event) => {
              event.preventDefault();
              void handleVerification();
            }}>
              <input
                type="text"
                value={verificationCode}
                onChange={(e) => setVerificationCode(e.target.value)}
                placeholder="请输入验证码"
                aria-label="文章验证码"
                className="min-w-0 flex-1 px-4 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="submit"
                className="shrink-0 px-6 py-2 bg-black text-white rounded hover:bg-[#ff7875] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500 motion-reduce:transition-none"
              >
                提交
              </button>
            </form>

            {verificationError && (
              <p className="text-[#ff4d4f] text-sm mt-2 text-center">
                {verificationError}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderArticleContent = () => {
    if (!article) return null;

    const visibleContent = !site?.isOpenVerifyArticle || isVerified
      ? article.content
      : article.content.split("\n", 10).join("\n") + "\n\n...\n\n> 请完成验证后继续阅读";
    return (
      <>
        {note?.summary && <p className="mb-6 text-sm leading-relaxed text-gray-600">{note.summary}</p>}
        <MarkdownRenderer content={visibleContent} isMobile={isMobileView} />
      </>
    );
  };

  const renderMobileView = () => {
    if (!article) return null;
    return (
      <div className="fixed inset-0 flex flex-col">
        {/* 返回按钮 */}
        <button
          onClick={handleBack}
          aria-label={note?.backLabel ?? "返回上一页"}
          className="fixed top-4 left-4 z-50 grid size-11 place-items-center bg-white rounded-lg shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500"
        >
          <svg
            className="w-6 h-6"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15 19l-7-7 7-7"
            />
          </svg>
        </button>

        {/* 固定在顶部的标题和目录 */}
        <div
          className={`blog-glass-float fixed top-0 left-0 right-0 bg-white z-10 transition-transform duration-300 has-[:focus-visible]:translate-y-0 motion-reduce:transition-none ${isHeaderVisible ? "translate-y-0" : "-translate-y-full"
            }`}
        >
          <div className="p-4 border-b">
            <div className="flex items-center justify-between mb-4 px-12">
              <h1 className="min-w-0 flex-1 truncate text-center text-xl font-bold" title={article.title}>
                {article.title}
              </h1>
              <ShareButton title={article.title} description={shareDescription} />
            </div>

            {/* 目录切换按钮 */}
            <button
              onClick={() => setShowToc(!showToc)}
              aria-expanded={showToc}
              aria-controls="article-mobile-toc"
              className="flex items-center rounded-sm text-gray-600 hover:text-black mb-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500"
            >
              <svg
                className={`w-4 h-4 mr-2 transition-transform motion-reduce:transition-none ${showToc ? "rotate-0" : "-rotate-90"
                  }`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 9l-7 7-7-7"
                />
              </svg>
              目录
            </button>

            {/* 文章目录 */}
            <div
              id="article-mobile-toc"
              aria-hidden={!showToc}
              className={`bg-gray-50 rounded-lg overflow-hidden transition-[max-height,visibility] duration-300 motion-reduce:transition-none ${showToc ? "visible max-h-64" : "invisible max-h-0"
                }`}
            >
              <div className="p-4">
                <div className="space-y-2 max-h-48 overflow-y-auto custom-scrollbar-thin">
                  {headings.map(({ level, text }, index) => {
                      return (
                        <button
                          key={index}
                          type="button"
                          tabIndex={showToc ? 0 : -1}
                          className="block min-h-9 w-full rounded-sm text-left text-gray-700 hover:text-black [overflow-wrap:anywhere] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gray-500"
                          style={{ paddingLeft: `${(level - 1) * 1}rem` }}
                          onClick={() => {
                            scrollToHeading(text);
                            setShowToc(false);
                          }}
                        >
                          {text}
                        </button>
                      );
                    })}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 文章内容 */}
        <div
          className="flex-1 overflow-y-auto custom-scrollbar-thin pt-24 pb-20"
          onScroll={(event) => {
            const scrollTop = event.currentTarget.scrollTop;
            const previous = scrollState.current;
            const headerVisible = scrollTop < 100 || scrollTop <= previous.top;
            previous.top = scrollTop;
            if (headerVisible !== previous.headerVisible) {
              previous.headerVisible = headerVisible;
              setIsHeaderVisible(headerVisible);
            }
          }}
        >
          <div className="p-4">
            <div className="prose max-w-none">{renderArticleContent()}</div>
            {/* 评论区 - 仅在已验证或未开启验证时显示 */}
            {(!site?.isOpenVerifyArticle || isVerified) && (
              <GiscusComments
                isOpenGiscus={site?.isOpenGiscus}
                giscusRepo={site?.giscusRepo}
                giscusRepoId={site?.giscusRepoId}
                giscusCategory={site?.giscusCategory}
                giscusCategoryId={site?.giscusCategoryId}
              />
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderDesktopView = () => {
    if (!article) return null;
    return (
      // 桌面端样式
      <div className="relative min-h-dvh w-full">
        {/* 右侧固定目录 */}
        <div
          id="article-desktop-toc"
          aria-hidden={!showSidebar}
          className={`blog-glass-float fixed top-0 right-0 w-[var(--blog-toc-width)] h-dvh bg-white shadow-lg transition-[transform,visibility] duration-300 motion-reduce:transition-none ${showSidebar ? "visible translate-x-0" : "invisible translate-x-full"
            }`}
        >
          <div className="sticky top-0 h-dvh overflow-y-auto custom-scrollbar-thin">
            <div className="p-6 border-b flex items-center justify-between">
              <h2 className="text-lg font-medium text-gray-900">目录</h2>
              <button
                onClick={() => setShowSidebar(false)}
                tabIndex={showSidebar ? 0 : -1}
                aria-label="关闭文章目录"
                className="grid size-11 shrink-0 place-items-center rounded-full text-gray-500 hover:text-gray-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500"
              >
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>
            <div className="p-6 border-b">
              <button
                onClick={handleReturnToList}
                tabIndex={showSidebar ? 0 : -1}
                className="flex min-h-11 items-center rounded-sm text-sm text-gray-600 hover:text-blue-600 transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500 motion-reduce:transition-none"
              >
                <svg
                  className="w-4 h-4 mr-2"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M10 19l-7-7m0 0l7-7m-7 7h18"
                  />
                </svg>
                {note?.backLabel ?? "返回文章列表"}
              </button>
            </div>
            <nav className="p-6 space-y-1.5">
              {headings.map(({ level, text }, index) => {
                  return (
                    <button
                      key={index}
                      type="button"
                      tabIndex={showSidebar ? 0 : -1}
                      className={`group flex min-h-9 w-full items-center rounded-sm py-1.5 text-left ${level === 1
                        ? "text-gray-900 font-medium"
                        : "text-gray-600"
                        } hover:text-blue-600 cursor-pointer text-sm transition-colors duration-150 ease-in-out focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gray-500 motion-reduce:transition-none`}
                      style={{ paddingLeft: `${(level - 1) * 1}rem` }}
                      onClick={() => {
                        scrollToHeading(text);
                      }}
                      title={text}
                    >
                      <span className="truncate">{text}</span>
                    </button>
                  );
                })}
            </nav>
          </div>
        </div>

        {/* 主要内容区域 */}
        <div
          className={`transition-[margin] duration-300 motion-reduce:transition-none ${showSidebar ? "mr-[var(--blog-toc-width)]" : "mr-0"
            } border-r h-dvh overflow-y-auto custom-scrollbar-thin`}
        >
          <div className="blog-reading-column max-w-4xl mx-auto py-8 px-8 relative">
            {!showSidebar && (
              <button
                onClick={() => setShowSidebar(true)}
                aria-label="打开文章目录"
                aria-controls="article-desktop-toc"
                aria-expanded={showSidebar}
                className="blog-glass-float fixed right-4 top-4 grid size-11 place-items-center bg-white rounded-full shadow-lg text-gray-500 hover:text-gray-700 transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500 motion-reduce:transition-none"
              >
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 6h16M4 12h16M4 18h16"
                  />
                </svg>
              </button>
            )}
            <div className="flex items-start justify-between gap-4 mb-8">
              <h1 className="min-w-0 flex-1 break-words text-4xl font-bold leading-tight">{article.title}</h1>
              <ShareButton title={article.title} description={shareDescription} />
            </div>
            {renderArticleContent()}
            {/* 评论区 - 仅在已验证或未开启验证时显示 */}
            {(!site?.isOpenVerifyArticle || isVerified) && (
              <GiscusComments
                isOpenGiscus={site?.isOpenGiscus}
                giscusRepo={site?.giscusRepo}
                giscusRepoId={site?.giscusRepoId}
                giscusCategory={site?.giscusCategory}
                giscusCategoryId={site?.giscusCategoryId}
              />
            )}
          </div>
        </div>
      </div>
    );
  };

  if (loading) return <ReadingSkeleton />;

  if (!article) {
    return (
      <div role={articleFailed ? "alert" : "status"} className="flex items-center justify-center h-full px-4 text-center text-gray-500">
        {articleFailed ? "文章暂时无法加载，请稍后刷新重试。" : "文章不存在"}
      </div>
    );
  }

  return (
    <div className="min-h-dvh w-full">
      {renderVerificationModal()}
      {isMobileView ? renderMobileView() : renderDesktopView()}
    </div>
  );
}
