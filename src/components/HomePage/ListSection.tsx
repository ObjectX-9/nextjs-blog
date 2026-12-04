'use client';

import Link from "next/link";
import { memo, type Ref } from "react";
import ViewCounter from "./ViewCounter";
import LikeButton from "./LikeButton";
import type { ArticleListItem } from "@/app/model/article";
import { useDeviceDetection } from "@/hooks/useDeviceDetection";
import { trackEvent } from "@/lib/analytics";

interface ListSectionProps {
  title: string;
  titleLink: string;
  items: ArticleListItem[];
  containerRef?: Ref<HTMLDivElement>;
}

export const ListSection = memo(function ListSection({ title, titleLink, items, containerRef }: ListSectionProps) {
  const isMobile = useDeviceDetection();
  if (!items) return null;
  return (
    <div ref={containerRef} className="blog-home-column w-full max-w-3xl my-0 mx-auto mt-10">
      <Link
        className="mb-4 mt-8 rounded-sm font-semibold cursor-pointer text-lg hover:underline text-gray-900 underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-500 focus-visible:ring-offset-2"
        href={titleLink}
      >
        {title}
      </Link>
      <div className="text-sm">
        <div className="grid grid-cols-6 py-2 mt-4 mb-1 font-medium text-gray-500 border-b border-gray-200">
          <div className="col-span-1 text-left">年份</div>
          <div className="col-span-5">
            <div className="flex items-center gap-3 sm:gap-4">
              <div className="w-10 shrink-0 text-left">日期</div>
              <div className="min-w-0 flex-1">标题</div>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-6 text-gray-700">
          {items?.map((item, idx) => {
            const date = new Date(item.createdAt!);
            const isSameYear = idx === 0 || date.getFullYear() !== new Date(items[idx - 1].createdAt!).getFullYear();

            return (
              <div
                key={item._id?.toString() || ""}
                className="relative col-span-6 min-w-0 rounded-sm transition-colors duration-150 hover:bg-gray-50 motion-reduce:transition-none"
              >
                <Link
                  href={`/articles/${item._id?.toString() || ""}`}
                  prefetch={false}
                  aria-label={item.title}
                  title={item.title}
                  className="absolute inset-0 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gray-500"
                  onClick={() => trackEvent('article_click', {
                    category: 'click',
                    properties: { articleId: item._id, title: item.title }
                  })}
                />
                <div className="pointer-events-none grid grid-cols-6">
                  <div
                    className={`col-span-1 text-left py-4 tabular-nums${!isSameYear ? "" : " border-b border-gray-200"}`}
                  >
                    {isSameYear && date.getFullYear()}
                  </div>
                  <div
                    className={`col-span-5 min-w-0 py-4 border-b border-gray-200${idx + 1 === items.length ? " border-b-0" : ""}`}
                  >
                    <div className="flex min-w-0 items-center gap-3 text-sm sm:gap-4">
                      <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
                        <div className="w-10 shrink-0 text-left tabular-nums">{`${date.getDate().toString().padStart(2, "0")}/${(date.getMonth() + 1).toString().padStart(2, "0")}`}</div>
                        <div className="min-w-0 flex-1 truncate" title={item.title}>{item.title}</div>
                      </div>
                      {
                        !isMobile && (
                          <div className="flex shrink-0 items-center gap-3 text-gray-500 text-xs tabular-nums">
                            <div className="pointer-events-auto relative z-10 flex items-center justify-start">
                              <LikeButton articleId={item._id?.toString() || ""} initialLikes={item.likes ?? 0} />
                            </div>
                            <div className="flex items-center justify-start cursor-default pointer-events-none">
                              <ViewCounter initialViews={item.views ?? 0} />
                            </div>
                          </div>
                        )
                      }
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
});
