"use client";

import { ReadingBodySkeleton } from "@/components/ReadingSkeleton";
import { SkeletonStatus } from "@/components/ui/skeleton";
import dynamic from "next/dynamic";
import { memo } from "react";

export function preloadMarkdownRenderer() {
    void import("./core/MarkdownRenderer").catch(() => undefined);
}

const LazyMarkdownRenderer = dynamic(
    () => import("./core/MarkdownRenderer").then((module) => module.MarkdownRenderer),
    {
        ssr: false,
        loading: () => (
            <div className="prose max-w-none">
                <SkeletonStatus>正在加载正文</SkeletonStatus>
                <ReadingBodySkeleton />
            </div>
        ),
    },
);

export default memo(LazyMarkdownRenderer);
