"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocalCache } from "@/app/hooks/useLocalCache";
import { observeNearViewport } from "@/lib/observe-near-viewport";

type ScreenshotListener = (src: string) => void;

interface ScreenshotRequest {
    controller: AbortController;
    listeners: Set<ScreenshotListener>;
    started: boolean;
}

const MAX_CONCURRENT_SCREENSHOTS = 2;
const SCREENSHOT_RETRY_DELAY = 15_000;
const FAILED_SCREENSHOT_LIMIT = 64;
const pending = new Map<string, ScreenshotRequest>();
const retryAfter = new Map<string, number>();
let running = 0;

function startQueuedScreenshots() {
    for (const [url, request] of pending) {
        if (running >= MAX_CONCURRENT_SCREENSHOTS) break;
        if (request.started) continue;

        request.started = true;
        running += 1;
        const timeout = setTimeout(() => request.controller.abort(), 10_000);
        void fetch(`/api/screenshot?url=${encodeURIComponent(url)}`, { signal: request.controller.signal })
            .then((response) => response.ok ? response.json() : null)
            .catch(() => null)
            .then((data) => {
                clearTimeout(timeout);
                running -= 1;
                if (pending.get(url) === request) pending.delete(url);
                startQueuedScreenshots();
                if (!request.listeners.size) return;
                if (typeof data?.screenshot === "string" && data.screenshot) {
                    for (const listener of request.listeners) listener(data.screenshot);
                    return;
                }

                retryAfter.set(url, Date.now() + SCREENSHOT_RETRY_DELAY);
                if (retryAfter.size > FAILED_SCREENSHOT_LIMIT) {
                    const oldest = retryAfter.keys().next().value;
                    if (oldest !== undefined) retryAfter.delete(oldest);
                }
            });
    }
}

function subscribeToScreenshot(url: string, listener: ScreenshotListener) {
    const request = pending.get(url) ?? {
        controller: new AbortController(),
        listeners: new Set<ScreenshotListener>(),
        started: false,
    };
    pending.set(url, request);
    request.listeners.add(listener);
    startQueuedScreenshots();

    return () => {
        request.listeners.delete(listener);
        if (request.listeners.size || pending.get(url) !== request) return;
        pending.delete(url);
        request.controller.abort();
    };
}

export default function SiteScreenshot({ url, title, sizes, className, unoptimized, children }: {
    url: string;
    title: string;
    sizes: string;
    className: string;
    unoptimized?: boolean;
    children?: ReactNode;
}) {
    const elementRef = useRef<HTMLDivElement>(null);
    const [image, setImage] = useState<{ url: string; src: string }>();
    const { getFromCache, setCache, clearCache } = useLocalCache();

    useEffect(() => {
        const element = elementRef.current;
        if (!element) return;

        let unsubscribe: (() => void) | undefined;
        const cacheKey = `project_screenshots_${url}`;
        const unwatch = observeNearViewport(element, () => {
            const cached = getFromCache<string>(cacheKey);
            if (cached) {
                setImage({ url, src: cached });
                return;
            }

            const retryAt = retryAfter.get(url);
            if (retryAt && retryAt > Date.now()) return;
            retryAfter.delete(url);
            unsubscribe = subscribeToScreenshot(url, (src) => {
                setCache(cacheKey, src);
                setImage({ url, src });
            });
        });

        return () => {
            unwatch?.();
            unsubscribe?.();
        };
    }, [url, getFromCache, setCache]);

    return (
        <div ref={elementRef} className={className}>
            {image?.url === url ? (
                <Image
                    src={image.src}
                    alt={title}
                    fill
                    sizes={sizes}
                    unoptimized={unoptimized}
                    className="rounded-lg object-contain"
                    onError={() => {
                        clearCache(`project_screenshots_${url}`);
                        retryAfter.set(url, Date.now() + SCREENSHOT_RETRY_DELAY);
                        if (retryAfter.size > FAILED_SCREENSHOT_LIMIT) {
                            const oldest = retryAfter.keys().next().value;
                            if (oldest !== undefined) retryAfter.delete(oldest);
                        }
                        setImage(undefined);
                    }}
                />
            ) : children}
        </div>
    );
}
