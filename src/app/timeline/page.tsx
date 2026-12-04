"use client";

import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";
import { TimelineEvent as TimelineEventComponent } from "./TimelineEvent";
import { ITimelineEvent } from "@/app/model/timeline";
import { timelinesBusiness } from "@/app/business/timelines";
import { useState, useEffect } from 'react';

export default function Timeline() {
  const [timelineEvents, setTimelineEvents] = useState<ITimelineEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const fetchTimelineEvents = async () => {
      try {
        const events = await timelinesBusiness.getTimelineEvents(undefined, signal);
        if (!signal.aborted) setTimelineEvents(events);
      } catch (err) {
        if (!signal.aborted) setError(err instanceof Error ? err.message : '获取时间线事件失败');
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    };

    queueMicrotask(() => {
      if (!signal.aborted) void fetchTimelineEvents();
    });
    return () => controller.abort();
  }, []);

  // Group events by year
  const eventsByYear = timelineEvents.reduce((acc, event) => {
    if (!acc[event.year]) {
      acc[event.year] = [];
    }
    acc[event.year].push(event);
    return acc;
  }, {} as Record<number, ITimelineEvent[]>);

  // Sort years in descending order
  const years = Object.keys(eventsByYear)
    .map(Number)
    .sort((a, b) => b - a);

  if (loading) {
    return (
      <main className="h-dvh min-w-0 flex-1 overflow-y-auto overscroll-contain px-4 py-8 sm:py-16">
        <div className="mx-auto w-full max-w-3xl">
          <h1 className="mb-4 text-2xl font-bold sm:mb-6 sm:text-3xl">时间笔记</h1>
          <p className="mb-4 text-sm sm:mb-6 sm:text-base">记录了生活中的重要时刻</p>
          <SkeletonStatus>正在加载时间笔记</SkeletonStatus>
          <Skeleton className="mb-6 h-6 w-16 sm:mb-8" />
          {[0, 1, 2].map((index) => (
            <div key={index} className="flex gap-4 sm:gap-8">
              <div className="flex flex-none flex-col items-center gap-2">
                <Skeleton className="size-6 rounded-full sm:size-8" />
                <div aria-hidden="true" className="w-px flex-1 bg-zinc-200" />
              </div>
              <div className="min-w-0 flex-1 space-y-3 pb-12 sm:pb-16">
                <Skeleton className="h-6 w-3/5" />
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="min-w-0 flex-1 h-dvh overflow-hidden">
        <div className="h-full overflow-y-auto overscroll-contain custom-scrollbar-thin px-4 sm:px-4 py-8 sm:py-16">
          <div className="w-full max-w-3xl mx-auto">
            <p role="alert" className="text-sm text-gray-600">时间笔记暂时无法加载，请稍后刷新重试。</p>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-w-0 flex-1 h-dvh overflow-hidden">
      <div className="h-full overflow-y-auto overscroll-contain custom-scrollbar-thin px-4 sm:px-4 py-8 sm:py-16">
        <div className="w-full max-w-3xl mx-auto">
          <h1 className="text-2xl sm:text-3xl font-bold mb-4 sm:mb-6">
            时间笔记
          </h1>
          <div className="mb-4 sm:mb-6 last:mb-0 text-sm sm:text-base">
            记录了生活中的重要时刻
          </div>
          {timelineEvents.length === 0 && (
            <p role="status" className="py-10 text-center text-sm text-gray-500">暂无时间笔记</p>
          )}
          {years.map((year) => (
            <div key={year} className="relative">
              <div className="text-xl sm:text-2xl font-medium tabular-nums mb-6 sm:mb-8">
                {year}
              </div>
              <div className="relative">
                {eventsByYear[year]
                  .sort((a, b) => b.month - a.month)
                  .map((event) => (
                    <TimelineEventComponent key={event._id || `${event.year}-${event.month}-${event.day}-${event.title}`} event={event} />
                  ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
