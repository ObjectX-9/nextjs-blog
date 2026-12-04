"use client";

import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";
import { Link } from "lucide-react";
import Image from "next/image";
import { IStack } from "@/app/model/stack";
import { useLayoutEffect, useState } from "react";
import { truncateText } from "@/utils/text";
import { stacksBusiness } from "../business/stacks";
import PageHeader from "@/components/PageHeader";

function StackSkeleton() {
  return (
    <Card className="min-w-0 flex-1">
      <div className="flex items-center gap-4 p-4">
        <Skeleton className="size-6 shrink-0" />
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-4 w-24 max-w-full" />
          <Skeleton className="h-3 w-4/5" />
        </div>
      </div>
    </Card>
  );
}

export default function Stack() {
  const [stackList, setStackList] = useState<IStack[]>([]);
  const [failedIcons, setFailedIcons] = useState(() => new Set<string>());
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  useLayoutEffect(() => {
    const cached = stacksBusiness.peekStacks();
    if (cached) {
      setStackList(cached);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;

    const fetchStacks = async () => {
      try {
        const stacks = await stacksBusiness.getStacks(signal);
        if (!signal.aborted) setStackList(stacks);
      } catch (error) {
        if (!signal.aborted) {
          console.error("获取技术栈失败:", error);
          setLoadFailed(true);
        }
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    };

    queueMicrotask(() => {
      if (!signal.aborted) void fetchStacks();
    });
    return () => controller.abort();
  }, []);

  return (
    <main className="flex h-dvh min-w-0 w-full box-border flex-col overflow-y-auto overscroll-contain custom-scrollbar-thin py-8 px-4 sm:px-8">
      <PageHeader
        title="技术栈"
        description="这里是我的常用栈，我使用这些工具来构建和维护我的项目。"
      />
      {loading && <SkeletonStatus>正在加载技术栈</SkeletonStatus>}
      {!loading && loadFailed && (
        <p role="alert" className="rounded-lg border border-gray-200 p-4 text-sm text-gray-600">技术栈暂时无法加载，请稍后刷新重试。</p>
      )}
      {!loading && !loadFailed && stackList.length === 0 && (
        <p role="status" className="py-10 text-center text-sm text-gray-500">暂无技术栈</p>
      )}
      <ul className="mt-4 grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {loading ? (
          // 显示骨架屏
          Array(8).fill(0).map((_, index) => (
            <li key={`skeleton-${index}`} className="flex">
              <StackSkeleton />
            </li>
          ))
        ) : (
          // 显示实际数据
          stackList.map((stackItem) => (
            <li key={stackItem._id as any} className="flex">
              <Card className="min-w-0 flex-1">
                <a
                  href={stackItem.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center h-full space-x-4 rounded-md p-4 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gray-500"
                >
                  {!stackItem.iconSrc || failedIcons.has(stackItem.iconSrc) ? (
                    <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded bg-gray-100 text-xs font-medium text-gray-600">
                      {Array.from(stackItem.title)[0] || "·"}
                    </span>
                  ) : <Image
                    src={stackItem.iconSrc}
                    width={24}
                    height={24}
                    alt=""
                    className="shrink-0"
                    onError={() => setFailedIcons((previous) => previous.has(stackItem.iconSrc) ? previous : new Set(previous).add(stackItem.iconSrc))}
                  />}
                  <div className="min-w-0 flex-1 space-y-1 [overflow-wrap:anywhere]">
                    <div
                      className="text-sm font-medium leading-snug flex items-center"
                    >
                      {stackItem.title}
                      <Link className="ml-1 shrink-0" size={14} aria-hidden="true" />
                    </div>
                    <p className="text-sm text-muted-foreground" title={stackItem.description}>
                      {truncateText(stackItem.description)}
                    </p>
                  </div>
                </a>
              </Card>
            </li>
          ))
        )}
      </ul>
    </main>
  );
}
