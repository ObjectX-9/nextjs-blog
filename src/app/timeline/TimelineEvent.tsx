"use client";

import type { ITimelineEvent } from "@/app/model/timeline";
import Image from "next/image";
import Link from "next/link";
import dynamic from "next/dynamic";
import { MapPin } from "lucide-react";
import { useRouter } from "next/navigation";
import { memo, useState, useRef, useLayoutEffect } from "react";
import { useNearViewport } from "@/hooks/useNearViewport";

const monthNames = [
  "1月",
  "2月",
  "3月",
  "4月",
  "5月",
  "6月",
  "7月",
  "8月",
  "9月",
  "10月",
  "11月",
  "12月",
];

const Tweet = dynamic(() => import("react-tweet").then((mod) => mod.Tweet), {
  ssr: false,
});

const TimelineTweet = memo(function TimelineTweet({ url }: { url: string }) {
  const { ref, nearViewport } = useNearViewport<HTMLDivElement>();
  const tweetId = url.split(/[?#]/, 1)[0].replace(/\/+$/, "").split("/").pop() || "";

  return (
    <div ref={ref} onClick={(e) => e.stopPropagation()} className="mt-3 min-h-8 w-full max-w-2xl sm:w-3/4">
      {nearViewport && <Tweet id={tweetId} />}
    </div>
  );
});

export function TimelineEvent({ event }: { event: ITimelineEvent }) {
  const router = useRouter();
  const [showImagePreview, setShowImagePreview] = useState(false);
  const [failedThumbnail, setFailedThumbnail] = useState<string>();
  const [previewResult, setPreviewResult] = useState<{ url?: string; failed: boolean }>();
  const imagePreviewRef = useRef<HTMLDialogElement>(null);
  const previewOpen = showImagePreview && Boolean(event.imageUrl);

  useLayoutEffect(() => {
    const dialog = imagePreviewRef.current;
    if (!previewOpen || !dialog) return;
    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
    };
  }, [previewOpen]);

  const handleEventClick = () => {
    if (event.ossPath && event._id) {
      router.push(`/timeline/${event._id}`);
    }
  };

  const handleImageClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setPreviewResult(undefined);
    setShowImagePreview(true);
  };

  const hasDetailContent = event.ossPath && event._id;

  return (
    <div
      className={`group relative flex gap-4 sm:gap-8 pb-12 sm:pb-16 ${hasDetailContent ? 'cursor-pointer rounded-lg p-4 -m-4 transition-colors motion-reduce:transition-none' : ''
        }`}
      onClick={hasDetailContent ? handleEventClick : undefined}
    >
      {/* Month circle and connecting line */}
      <div className="flex-none relative flex flex-col items-center">
        <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-black text-white flex items-center justify-center text-[10px] sm:text-xs font-medium tabular-nums">
          {monthNames[event.month - 1]}
        </div>
        <div className="absolute top-8 sm:top-10 bottom-0 w-[1px] bg-gray-200 group-last:hidden" />
      </div>

      {/* Content */}
      <div className="flex-1 flex flex-col justify-center min-w-0 [overflow-wrap:anywhere]">
        {/* 标题和标签行 */}
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <h2 className="text-xl sm:text-2xl font-medium text-gray-900">
            {hasDetailContent ? (
              <Link href={`/timeline/${event._id}`} prefetch={false} onClick={(e) => e.stopPropagation()} className="rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500">
                {event.title}
              </Link>
            ) : event.title}
          </h2>

          {/* 标签组 */}
          <div className="flex items-center gap-2 flex-wrap">
            {hasDetailContent && (
              <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-600 border border-gray-200">
                📖 详情
              </span>
            )}

            {event.location && (
              <span className="inline-flex max-w-full items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-600 border border-gray-200">
                <MapPin size={12} aria-hidden="true" className="mr-1 shrink-0" />
                {event.location}
              </span>
            )}

            {event.isAdminOnly && (
              <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-600 border border-gray-200">
                🔒 私密
              </span>
            )}
          </div>
        </div>

        <p className="text-gray-600 text-base sm:text-lg mb-3 leading-relaxed">
          {event.description}
        </p>

        {/* Links */}
        {event.links && event.links.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-3">
            {event.links.map((link, index) => (
              <a
                key={index}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-6 max-w-full items-center px-3 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-700 hover:bg-gray-200 transition-colors border border-gray-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500 motion-reduce:transition-none"
                onClick={(e) => e.stopPropagation()}
              >
                🔗 {link.text}
              </a>
            ))}
          </div>
        )}

        {/* Tweet */}
        {event.tweetUrl && <TimelineTweet url={event.tweetUrl} />}

        {/* Image */}
        {event.imageUrl && (
          <div className="mt-3 w-full sm:w-3/4 max-w-2xl" data-image-area>
            <div className="relative aspect-[16/9] rounded-lg overflow-hidden border border-gray-200 bg-gray-100 cursor-pointer">
              {failedThumbnail === event.imageUrl ? (
                <p role="status" className="absolute inset-0 grid place-items-center px-4 text-center text-sm text-gray-600">缩略图暂不可用，点击查看原图</p>
              ) : <Image
                src={event.imageUrl}
                alt={event.title}
                fill
                className="object-cover"
                sizes="(max-width: 639px) calc(100vw - 72px), (max-width: 799px) calc(75vw - 72px), 528px"
                onError={() => setFailedThumbnail(event.imageUrl)}
              />}
              {/* 透明覆盖层，确保点击事件被正确捕获 */}
              <button
                type="button"
                aria-label={`查看 ${event.title} 的图片`}
                className="absolute inset-0 w-full h-full z-10 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gray-500"
                onClick={handleImageClick}
              />
            </div>
          </div>
        )}
      </div>

      {/* 图片预览模态框 */}
      {showImagePreview && event.imageUrl && (
        <dialog
          ref={imagePreviewRef}
          aria-label="时间笔记图片预览"
          className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none border-0 bg-black bg-opacity-80 flex items-center justify-center p-4 backdrop:bg-transparent"
          style={{ zIndex: 9999 }}
          onCancel={(e) => {
            e.preventDefault();
            setShowImagePreview(false);
          }}
          onClick={(e) => {
            e.stopPropagation();
            setShowImagePreview(false);
          }}
        >
          {/* 关闭按钮 */}
          <button
            type="button"
            aria-label="关闭图片预览"
            onClick={() => setShowImagePreview(false)}
            className="absolute top-6 right-6 grid size-11 place-items-center text-white hover:text-gray-300 transition-colors bg-black bg-opacity-50 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-reduce:transition-none"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

          {/* 图片容器 */}
          <div className="relative max-w-6xl max-h-[90dvh] flex items-center justify-center">
            {previewResult?.url !== event.imageUrl && (
              <p role="status" className="pointer-events-none absolute inset-0 grid place-items-center px-4 text-center text-sm text-white/80">正在加载图片</p>
            )}
            {previewResult?.url === event.imageUrl && previewResult?.failed ? (
              <p role="status" className="grid min-h-48 w-[800px] max-w-[90vw] place-items-center p-6 text-center text-sm text-white/80">图片暂时无法加载</p>
            ) : <Image
              src={event.imageUrl}
              alt={event.title}
              className="max-w-full max-h-full object-contain rounded-lg shadow-2xl"
              onClick={(e) => e.stopPropagation()}
              style={{
                maxWidth: '90vw',
                maxHeight: '90dvh'
              }}
              width={800}
              height={600}
              unoptimized
              onLoad={() => setPreviewResult({ url: event.imageUrl, failed: false })}
              onError={() => setPreviewResult({ url: event.imageUrl, failed: true })}
            />}
          </div>
        </dialog>
      )}
    </div>
  );
}
