"use client";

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
                <div className="space-y-4 motion-safe:animate-pulse">
                    <div className="h-4 w-full rounded bg-gray-200" />
                    <div className="h-4 w-5/6 rounded bg-gray-200" />
                    <div className="h-4 w-4/6 rounded bg-gray-200" />
                </div>
            </div>
        ),
    },
);

export default memo(LazyMarkdownRenderer);
