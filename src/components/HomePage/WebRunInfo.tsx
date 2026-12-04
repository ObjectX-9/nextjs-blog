"use client";

import { useSiteStore } from "@/store/site";
import { useShallow } from "zustand/react/shallow";
import { useEffect, useLayoutEffect, useState, useRef, useMemo, useCallback, memo } from "react";
import { Heart, Eye, QrCode, X, Users } from "lucide-react";
import Image from "next/image";
import React from "react";
import StatIndicator from "./StatIndicator";
import Divider from "./Divider";
import { useDeviceDetection } from "@/hooks/useDeviceDetection";

const LIKE_KEY = "site_liked";
const REALTIME_INTERVAL = 30_000;
const TOTALS_INTERVAL = 120_000;
let cachedTrafficTotals: { pageViews: number; uniqueVisitors: number; fetchedAt: number } | undefined;

// 图片预览组件
const ImagePreview = memo(({
  src,
  alt,
  onClose,
  lockBody = true,
}: {
  src: string;
  alt: string;
  onClose: () => void;
  lockBody?: boolean;
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    if (lockBody) document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      if (lockBody) document.body.style.overflow = previousOverflow;
    };
  }, [lockBody]);

  return (
    <dialog
      ref={dialogRef}
      aria-label={alt}
      className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none border-0 p-4 bg-black/60 flex items-center justify-center z-[200] backdrop:bg-transparent"
      onClick={onClose}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }}
    >
      <div className="relative max-w-[90vw] max-h-[90dvh]">
        <button
          type="button"
          aria-label="关闭图片预览"
          onClick={onClose}
          className="fixed top-4 right-4 z-10 grid size-11 place-items-center rounded-full bg-black/50 text-white hover:text-gray-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <X className="w-6 h-6" />
        </button>
        <Image
          src={src}
          alt={alt}
          width={500}
          height={500}
          className="max-w-full max-h-[90dvh] object-contain"
          sizes="(min-width: 556px) 500px, 90vw"
          onClick={(e) => e.stopPropagation()}
        />
      </div>
    </dialog>
  );
});

ImagePreview.displayName = 'ImagePreview';

// Web端二维码展示组件
const QrcodePopover = memo(({
  site,
  onClose,
}: {
  site: any;
  onClose: () => void;
}) => {
  const [previewImage, setPreviewImage] = useState<{
    src: string;
    alt: string;
  } | null>(null);

  const handleImageClick = useCallback((src: string, alt: string) => {
    setPreviewImage({ src, alt });
  }, []);

  return (
    <div className="fixed md:absolute bottom-full right-0 mb-2 bg-white rounded-xl shadow-2xl z-[100]">
      <div className="relative p-4">
        <div className="absolute -bottom-2 right-6 w-4 h-4 bg-white transform rotate-45" />
        <div className="flex gap-6">
          {site?.qrcode && (
            <div className="text-center" key="wechat">
              <button
                type="button"
                aria-label="查看微信二维码大图"
                className="relative w-20 h-20 rounded-lg cursor-pointer hover:opacity-80 transition-opacity focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500 motion-reduce:transition-none"
                onClick={() => handleImageClick(site.qrcode, "微信二维码")}
              >
                <Image
                  src={site.qrcode}
                  alt="二维码"
                  fill
                  sizes="80px"
                  className="object-contain rounded-lg"
                  priority
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    target.style.display = "none";
                  }}
                />
              </button>
              <div className="text-xs text-gray-500 mt-2">微信</div>
            </div>
          )}
          {site?.appreciationCode && (
            <div className="text-center" key="appreciation">
              <button
                type="button"
                aria-label="查看赞赏码大图"
                className="relative w-20 h-20 rounded-lg cursor-pointer hover:opacity-80 transition-opacity focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500 motion-reduce:transition-none"
                onClick={() =>
                  handleImageClick(site.appreciationCode, "赞赏码")
                }
              >
                <Image
                  src={site.appreciationCode}
                  alt="赞赏码"
                  fill
                  sizes="80px"
                  className="object-contain rounded-lg"
                  priority
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    target.style.display = "none";
                  }}
                />
              </button>
              <div className="text-xs text-gray-500 mt-2">赞赏</div>
            </div>
          )}
          {site?.wechatGroup && (
            <div className="text-center" key="group">
              <button
                type="button"
                aria-label="查看公众号二维码大图"
                className="relative w-20 h-20 rounded-lg cursor-pointer hover:opacity-80 transition-opacity focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500 motion-reduce:transition-none"
                onClick={() => handleImageClick(site.wechatGroup, "微信公众号")}
              >
                <Image
                  src={site.wechatGroup}
                  alt="微信公众号"
                  fill
                  sizes="80px"
                  className="object-contain rounded-lg"
                  priority
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    target.style.display = "none";
                  }}
                />
              </button>
              <div className="text-xs text-gray-500 mt-2">公众号</div>
            </div>
          )}
        </div>
      </div>
      {previewImage && (
        <ImagePreview
          src={previewImage.src}
          alt={previewImage.alt}
          onClose={() => setPreviewImage(null)}
        />
      )}
    </div>
  );
});

QrcodePopover.displayName = 'QrcodePopover';

// 移动端二维码展示组件
const QrcodeModal = memo(({ site, onClose }: { site: any; onClose: () => void }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  const [previewImage, setPreviewImage] = useState<{
    src: string;
    alt: string;
  } | null>(null);

  const handleModalClick = useCallback((e: React.MouseEvent) => {
    // 点击背景时关闭
    if (e.target === e.currentTarget) {
      onClose();
    }
  }, [onClose]);

  const handleCloseClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation(); // 阻止事件冒泡
    onClose();
  }, [onClose]);

  const handleImageClick = useCallback((src: string, alt: string) => {
    setPreviewImage({ src, alt });
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-label="关注我"
      className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none border-0 p-4 bg-black/60 flex items-center justify-center z-50 backdrop:bg-transparent"
      onClick={handleModalClick}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div
        className="relative bg-white rounded-xl w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain p-6 pt-16"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          aria-label="关闭二维码弹窗"
          className="absolute top-2 right-2 grid size-11 place-items-center rounded-full bg-gray-100 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500"
          onClick={handleCloseClick}
        >
          <span className="text-gray-500 text-lg">&times;</span>
        </button>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {site?.qrcode && (
            <div className="text-center" key="wechat">
              <button
                type="button"
                aria-label="查看微信二维码大图"
                className="relative w-28 h-28 mx-auto rounded-lg cursor-pointer hover:opacity-80 transition-opacity focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500 motion-reduce:transition-none"
                onClick={() => handleImageClick(site.qrcode, "微信二维码")}
              >
                <Image
                  src={site.qrcode}
                  alt="二维码"
                  fill
                  sizes="112px"
                  className="object-contain rounded-lg"
                  priority
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    target.style.display = "none";
                  }}
                />
              </button>
              <div className="text-xs text-gray-500 mt-2">微信</div>
            </div>
          )}
          {site?.appreciationCode && (
            <div className="text-center" key="appreciation">
              <button
                type="button"
                aria-label="查看赞赏码大图"
                className="relative w-28 h-28 mx-auto rounded-lg cursor-pointer hover:opacity-80 transition-opacity focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500 motion-reduce:transition-none"
                onClick={() =>
                  handleImageClick(site.appreciationCode, "赞赏码")
                }
              >
                <Image
                  src={site.appreciationCode}
                  alt="赞赏码"
                  fill
                  sizes="112px"
                  className="object-contain rounded-lg"
                  priority
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    target.style.display = "none";
                  }}
                />
              </button>
              <div className="text-xs text-gray-500 mt-2">赞赏</div>
            </div>
          )}
          {site?.wechatGroup && (
            <div className="text-center" key="group">
              <button
                type="button"
                aria-label="查看公众号二维码大图"
                className="relative w-28 h-28 mx-auto rounded-lg cursor-pointer hover:opacity-80 transition-opacity focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500 motion-reduce:transition-none"
                onClick={() => handleImageClick(site.wechatGroup, "微信公众号")}
              >
                <Image
                  src={site.wechatGroup}
                  alt="微信公众号"
                  fill
                  sizes="112px"
                  className="object-contain rounded-lg"
                  priority
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    target.style.display = "none";
                  }}
                />
              </button>
              <div className="text-xs text-gray-500 mt-2">公众号</div>
            </div>
          )}
        </div>
      </div>
      {previewImage && (
        <ImagePreview
          src={previewImage.src}
          alt={previewImage.alt}
          onClose={() => setPreviewImage(null)}
          lockBody={false}
        />
      )}
    </dialog>
  );
});

QrcodeModal.displayName = 'QrcodeModal';

export const WebRunInfo = () => {
  const site = useSiteStore(useShallow(({ site }) => ({
    likeCount: site?.likeCount,
    visitCount: site?.visitCount,
    qrcode: site?.qrcode,
    appreciationCode: site?.appreciationCode,
    wechatGroup: site?.wechatGroup,
  })));
  const updateLikeCount = useSiteStore((state) => state.updateLikeCount);
  const statsRef = useRef<HTMLDivElement>(null);
  const [statsVisible, setStatsVisible] = useState(false);
  const lastStatsRefresh = useRef(0);
  const isMobile = useDeviceDetection(768);

  const [state, setState] = useState({
    isLiking: false,
    hasLiked: false,
    showQrcode: false,
  });

  // 埋点统计数据
  const [analyticsData, setAnalyticsData] = useState({
    pageViews: 0,
    uniqueVisitors: 0,
    realtimeCount: 0,
  });

  const qrcodeRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const closeTimeoutRef = useRef<NodeJS.Timeout>();

  useEffect(() => () => clearTimeout(closeTimeoutRef.current), []);

  useEffect(() => {
    const element = statsRef.current;
    if (!element) return;
    if (typeof IntersectionObserver === "undefined") {
      setStatsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(([entry]) => {
      setStatsVisible(entry.isIntersecting);
    }, { rootMargin: "160px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // 检查点赞状态
  useEffect(() => {
    try {
      const likedStatus = localStorage.getItem(LIKE_KEY) === "true";
      setState(prev => ({ ...prev, hasLiked: likedStatus }));
    } catch (error) {
      console.error("Error getting liked status:", error);
    }
  }, []);

  // 获取埋点统计数据
  useEffect(() => {
    if (!statsVisible) return;

    const controller = new AbortController();
    const { signal } = controller;
    let pending = false;
    let lastRefresh = 0;

    if (cachedTrafficTotals) {
      const { pageViews, uniqueVisitors } = cachedTrafficTotals;
      setAnalyticsData((previous) => ({ ...previous, pageViews, uniqueVisitors }));
    }

    const refreshStats = async () => {
      if (pending || document.hidden) return;
      const startedAt = Date.now();
      pending = true;
      lastRefresh = startedAt;
      const includeTotals = startedAt - (cachedTrafficTotals?.fetchedAt ?? 0) >= TOTALS_INTERVAL;
      try {
        const query = includeTotals ? 'range=all&view=counts' : 'view=realtime';
        const res = await fetch(`/api/analytics/stats?${query}`, { signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (signal.aborted) return;
        lastStatsRefresh.current = startedAt;
        if (includeTotals) {
          const pageViews = data.overview?.pageViews || 0;
          const uniqueVisitors = data.overview?.uniqueVisitors || 0;
          cachedTrafficTotals = { pageViews, uniqueVisitors, fetchedAt: startedAt };
          setAnalyticsData({ pageViews, uniqueVisitors, realtimeCount: data.realtimeCount?.count || 0 });
        } else {
          setAnalyticsData((previous) => ({ ...previous, realtimeCount: data.count || 0 }));
        }
      } catch (error) {
        if (!signal.aborted) console.error('获取统计数据失败:', error);
      } finally {
        pending = false;
      }
    };

    const refreshIfDue = () => {
      if (Date.now() - Math.max(lastRefresh, lastStatsRefresh.current) >= REALTIME_INTERVAL) void refreshStats();
    };
    refreshIfDue();
    const interval = setInterval(refreshIfDue, REALTIME_INTERVAL);
    document.addEventListener("visibilitychange", refreshIfDue);
    return () => {
      controller.abort();
      clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshIfDue);
    };
  }, [statsVisible]);



  // 处理点赞
  const handleLike = useCallback(async () => {
    if (state.isLiking || state.hasLiked) return;

    setState(prev => ({ ...prev, isLiking: true }));
    try {
      await updateLikeCount();
      localStorage.setItem(LIKE_KEY, "true");
      setState(prev => ({ ...prev, hasLiked: true, isLiking: false }));
    } catch (error) {
      console.error("Error liking site:", error);
      setState(prev => ({ ...prev, isLiking: false }));
    }
  }, [state.isLiking, state.hasLiked, updateLikeCount]);

  // 处理鼠标进入
  const handleMouseEnter = useCallback(() => {
    if (!isMobile) {
      if (closeTimeoutRef.current) {
        clearTimeout(closeTimeoutRef.current);
      }
      setState(prev => ({ ...prev, showQrcode: true }));
    }
  }, [isMobile]);

  // 处理鼠标离开
  const handleMouseLeave = useCallback((e: React.MouseEvent) => {
    if (!isMobile && !popoverRef.current?.contains(e.relatedTarget as Node)) {
      closeTimeoutRef.current = setTimeout(() => {
        setState(prev => ({ ...prev, showQrcode: false }));
      }, 2000);
    }
  }, [isMobile]);

  // 处理弹出框鼠标离开
  const handlePopoverMouseLeave = useCallback((e: React.MouseEvent) => {
    if (!isMobile && !qrcodeRef.current?.contains(e.relatedTarget as Node)) {
      closeTimeoutRef.current = setTimeout(() => {
        setState(prev => ({ ...prev, showQrcode: false }));
      }, 2000);
    }
  }, [isMobile]);

  // 处理弹出框鼠标进入
  const handlePopoverMouseEnter = useCallback(() => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
    }
  }, []);

  // 处理二维码点击
  const handleQrcodeClick = useCallback(() => {
    setState(prev => ({ ...prev, showQrcode: !prev.showQrcode }));
  }, []);

  // 点击外部关闭二维码
  useEffect(() => {
    if (isMobile || !state.showQrcode) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (qrcodeRef.current && !qrcodeRef.current.contains(event.target as Node)) {
        setState(prev => ({ ...prev, showQrcode: false }));
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isMobile, state.showQrcode]);

  // 计算二维码数量
  const qrcodeCount = useMemo(() => {
    return [site?.qrcode, site?.appreciationCode, site?.wechatGroup].filter(
      Boolean
    ).length;
  }, [site?.qrcode, site?.appreciationCode, site?.wechatGroup]);

  // 判断是否有任何二维码
  const hasAnyQrcode = useMemo(() => qrcodeCount > 0, [qrcodeCount]);

  return (
    <div ref={statsRef} className="flex flex-wrap md:flex-nowrap items-center gap-2 md:overflow-visible py-1">
      <StatIndicator
        icon={<Heart />}
        label="喜欢"
        value={site?.likeCount || 0}
        bgColor={state.hasLiked ? "bg-gray-200" : "bg-[#ff7e95]/20 hover:bg-[#ff7e95]/30"}
        iconColor={state.hasLiked ? "fill-[#ff7e95] text-[#ff7e95]" : "text-[#ff7e95]"}
        onClick={handleLike}
        isDisabled={state.hasLiked}
        title={state.hasLiked ? "您已经点过赞啦" : "点赞支持一下"}
      />

      <Divider />

      <StatIndicator
        icon={<Eye />}
        label="访问人数"
        value={(site?.visitCount || 0) + analyticsData.uniqueVisitors}
        bgColor="bg-blue-500/20"
        iconColor="text-blue-500"
        title={`页面浏览量: ${analyticsData.pageViews}`}
      />

      <Divider />

      <StatIndicator
        icon={<Users />}
        label="在线人数"
        value={analyticsData.realtimeCount}
        bgColor="bg-[#48bfaf]/20"
        iconColor="text-[#48bfaf]"
        title="当前在线人数"
      />

      <Divider />

      {hasAnyQrcode && (
        <div
          className="relative"
          ref={qrcodeRef}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          style={{ zIndex: 9 }}
        >
          <StatIndicator
            icon={<QrCode />}
            label="关注我"
            onClick={handleQrcodeClick}
            expanded={state.showQrcode}
            value={qrcodeCount}
            bgColor="bg-purple-500/20 hover:bg-purple-500/30"
            iconColor="text-purple-500"
          />

          {state.showQrcode &&
            (isMobile ? (
              <QrcodeModal site={site} onClose={() => setState(prev => ({ ...prev, showQrcode: false }))} />
            ) : (
              <div
                ref={popoverRef}
                onMouseLeave={handlePopoverMouseLeave}
                onMouseEnter={handlePopoverMouseEnter}
              >
                <QrcodePopover
                  site={site}
                  onClose={() => setState(prev => ({ ...prev, showQrcode: false }))}
                />
              </div>
            ))}
        </div>
      )}
    </div>
  );
};
