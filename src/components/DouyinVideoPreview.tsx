'use client';

import { useEffect, useState } from 'react';
import { Video } from 'lucide-react';
import { useNearViewport } from '@/hooks/useNearViewport';

interface DouyinVideoInfo {
    videoUrl: string;
    coverUrl: string;
    title: string;
    author: string;
}

interface DouyinVideoPreviewProps {
    url: string;
    className?: string;
    autoPlay?: boolean;
}

const VIDEO_INFO_TTL = 30_000;
const VIDEO_INFO_CACHE_LIMIT = 24;
const cachedVideoInfo = new Map<string, { data: DouyinVideoInfo; expiresAt: number }>();
const pendingVideoInfo = new Map<string, {
    controller: AbortController;
    promise: Promise<DouyinVideoInfo>;
    subscribers: number;
}>();

function loadVideoInfo(url: string) {
    const pending = pendingVideoInfo.get(url);
    if (pending) return pending;

    const controller = new AbortController();
    const promise = fetch('/api/douyin/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
        signal: controller.signal,
    }).then(async (response): Promise<DouyinVideoInfo> => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        if (data.videoUrl && !controller.signal.aborted) {
            cachedVideoInfo.delete(url);
            cachedVideoInfo.set(url, { data, expiresAt: Date.now() + VIDEO_INFO_TTL });
            if (cachedVideoInfo.size > VIDEO_INFO_CACHE_LIMIT) {
                const oldest = cachedVideoInfo.keys().next().value;
                if (oldest !== undefined) cachedVideoInfo.delete(oldest);
            }
        }
        return data;
    }).finally(() => {
        if (pendingVideoInfo.get(url)?.controller === controller) pendingVideoInfo.delete(url);
    });

    const entry = { controller, promise, subscribers: 0 };
    pendingVideoInfo.set(url, entry);
    return entry;
}

function useDouyinVideo(url: string) {
    const { ref, nearViewport } = useNearViewport<HTMLDivElement>();
    const [result, setResult] = useState<{ url: string; videoInfo?: DouyinVideoInfo; error?: string }>();
    const [failedPlayback, setFailedPlayback] = useState<DouyinVideoInfo>();

    useEffect(() => {
        if (!nearViewport) return;

        const cached = cachedVideoInfo.get(url);
        if (cached && cached.expiresAt > Date.now()) {
            setResult({ url, videoInfo: cached.data });
            return;
        }

        const entry = loadVideoInfo(url);
        let active = true;
        entry.subscribers += 1;

        entry.promise.then((videoInfo) => {
            if (active) setResult({ url, videoInfo });
        }).catch((error) => {
            if (active) setResult({ url, error: error instanceof Error ? error.message : '解析失败' });
        });

        return () => {
            active = false;
            entry.subscribers -= 1;
            if (entry.subscribers === 0 && pendingVideoInfo.get(url) === entry) {
                pendingVideoInfo.delete(url);
                entry.controller.abort();
            }
        };
    }, [nearViewport, url]);

    const current = result?.url === url ? result : undefined;
    const playbackFailed = current?.videoInfo !== undefined && failedPlayback === current.videoInfo;
    return {
        ref, nearViewport, loading: !current, videoInfo: current?.videoInfo,
        error: current?.error || (playbackFailed ? '视频加载失败，请查看原视频' : undefined),
        onPlaybackError: () => setFailedPlayback(current?.videoInfo),
    };
}

export function DouyinVideoPreview({ url, className = '', autoPlay }: DouyinVideoPreviewProps) {
    const { ref, nearViewport, loading, videoInfo, error, onPlaybackError } = useDouyinVideo(url);

    if (loading) {
        return (
            <div ref={ref} className={`w-full h-full bg-gray-100 rounded-lg flex items-center justify-center ${className}`}>
                <div className="text-center">
                    {nearViewport && <div className="motion-safe:animate-spin rounded-full h-6 w-6 border-b-2 border-pink-500 mx-auto mb-2" />}
                    <p className="text-xs text-gray-500">{nearViewport ? "解析中…" : "抖音视频"}</p>
                </div>
            </div>
        );
    }

    if (error || !videoInfo?.videoUrl) {
        return (
            <div className={`w-full h-full bg-gradient-to-br from-pink-50 to-purple-50 rounded-lg flex flex-col items-center justify-center ${className}`}>
                <Video size={30} className="mb-2 text-pink-500" aria-hidden="true" />
                <p className="text-sm text-gray-600">抖音视频</p>
                {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
                <a href={url} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-500 mt-2 hover:underline">
                    查看原视频 →
                </a>
            </div>
        );
    }

    const proxyUrl = `/api/douyin/proxy?url=${encodeURIComponent(videoInfo.videoUrl)}`;
    return (
        <video
            src={proxyUrl}
            controls
            onError={onPlaybackError}
            autoPlay={autoPlay}
            className={`w-full h-full object-contain bg-black rounded-lg ${className}`}
            poster={videoInfo.coverUrl}
            preload="none"
            playsInline
        />
    );
}

// 用于前端展示的抖音视频播放器
export function DouyinVideoPlayer({ url, title, thumbnail }: { url: string; title?: string; thumbnail?: string }) {
    const { ref, nearViewport, loading, videoInfo, error, onPlaybackError } = useDouyinVideo(url);

    if (loading) {
        return (
            <div ref={ref} className="relative aspect-video overflow-hidden rounded-lg bg-gray-100 shadow-sm flex items-center justify-center">
                <div className="text-center">
                    {nearViewport && <div className="motion-safe:animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900 mx-auto mb-2" />}
                    <p className="text-gray-500 text-sm">{nearViewport ? "正在解析抖音视频…" : title || "抖音视频"}</p>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="relative aspect-video overflow-hidden rounded-lg bg-gray-100 shadow-sm flex items-center justify-center">
                <div className="text-center p-4">
                    <p className="text-red-500 text-sm mb-2">{videoInfo ? '视频加载失败' : '视频解析失败'}</p>
                    <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-500 text-sm hover:underline"
                    >
                        点击查看原视频 →
                    </a>
                </div>
            </div>
        );
    }

    if (!videoInfo?.videoUrl) {
        return (
            <div className="relative aspect-video overflow-hidden rounded-lg bg-gray-100 shadow-sm flex items-center justify-center">
                <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-500 text-sm hover:underline"
                >
                    点击查看抖音视频 →
                </a>
            </div>
        );
    }

    const proxyUrl = `/api/douyin/proxy?url=${encodeURIComponent(videoInfo.videoUrl)}`;
    return (
        <div className="relative aspect-video overflow-hidden rounded-lg bg-gray-50 shadow-sm">
            <video
                src={proxyUrl}
                controls
                onError={onPlaybackError}
                className="w-full h-full object-contain bg-black"
                poster={videoInfo.coverUrl || thumbnail}
                preload="none"
                playsInline
                crossOrigin="anonymous"
            />
            {(title || videoInfo.title) && (
                <div className="pointer-events-none absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-3">
                    <p className="text-white text-sm font-medium truncate">
                        {title || videoInfo.title}
                    </p>
                    {videoInfo.author && (
                        <p className="truncate text-white/70 text-xs">@{videoInfo.author}</p>
                    )}
                </div>
            )}
        </div>
    );
}
