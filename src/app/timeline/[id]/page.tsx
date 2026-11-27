"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import type { ITimelineEvent } from "@/app/model/timeline";
import MarkdownRenderer, { preloadMarkdownRenderer } from "@/components/customMdRender/LazyMarkdownRenderer";
import "@/styles/markdown.css";
import { useParams, useRouter } from "next/navigation";
import { timelinesBusiness } from "@/app/business/timelines";
import { scrollToHeading } from "@/utils/heading-utils";
import { useDeviceDetection } from "@/hooks/useDeviceDetection";

// 扩展接口用于包含动态加载的content
interface ITimelineEventWithContent extends ITimelineEvent {
    content?: string;
}

export default function TimelineDetailPage() {
    const { id } = useParams<{ id: string }>();
    const router = useRouter();
    const [event, setEvent] = useState<ITimelineEventWithContent | null>(null);
    const [loading, setLoading] = useState(true);
    const [contentLoading, setContentLoading] = useState(false);
    const [showToc, setShowToc] = useState(true);
    const [showSidebar, setShowSidebar] = useState(false);
    const scrollState = useRef({ top: 0, headerVisible: true });
    const [isHeaderVisible, setIsHeaderVisible] = useState(true);
    const isMobileView = useDeviceDetection(640);
    const content = event?.content;
    const headings = useMemo(() => content?.split("\n")
        .filter((line) => line.startsWith("#"))
        .map((heading) => ({
            level: heading.match(/^#+/)?.[0].length || 1,
            text: heading.replace(/^#+\s+/, ""),
        })) ?? [], [content]);

    useEffect(() => {
        if (!id) return;

        const controller = new AbortController();
        const { signal } = controller;
        const fetchEvent = async () => {
            setLoading(true);
            setContentLoading(false);
            setEvent(null);
            scrollState.current = { top: 0, headerVisible: true };
            setIsHeaderVisible(true);

            try {
                const eventData: ITimelineEventWithContent = await timelinesBusiness.getTimelineEvent(id, signal);
                if (signal.aborted) return;

                setEvent(eventData);
                setContentLoading(Boolean(eventData.ossPath));
                setLoading(false);

                if (eventData.ossPath) {
                    preloadMarkdownRenderer();
                    try {
                        const response = await fetch(`/api/proxy-content?url=${encodeURIComponent(eventData.ossPath)}`, { signal });
                        const data = await response.json();
                        if (signal.aborted) return;
                        if (response.ok) setEvent({ ...eventData, content: data.data.content });
                        else console.error("获取文件内容失败:", data.error);
                    } catch (error) {
                        if (!signal.aborted) console.error("获取文件内容失败:", error);
                    } finally {
                        if (!signal.aborted) setContentLoading(false);
                    }
                }
            } catch (error) {
                if (!signal.aborted) console.error("获取时间轴事件失败:", error);
                if (!signal.aborted) setLoading(false);
            }
        };

        queueMicrotask(() => {
            if (!signal.aborted) void fetchEvent();
        });
        return () => controller.abort();
    }, [id]);

    // 骨架屏组件
    const EventSkeleton = () => (
        <div className="animate-pulse space-y-8">
            <div className="h-12 bg-gray-200 rounded w-3/4"></div>
            <div className="space-y-6">
                <div className="h-4 bg-gray-200 rounded w-full"></div>
                <div className="h-4 bg-gray-200 rounded w-5/6"></div>
                <div className="h-4 bg-gray-200 rounded w-4/6"></div>
            </div>
            <div className="space-y-4">
                <div className="h-6 bg-gray-200 rounded w-1/3"></div>
                <div className="space-y-2">
                    <div className="h-4 bg-gray-200 rounded w-full"></div>
                    <div className="h-4 bg-gray-200 rounded w-5/6"></div>
                    <div className="h-4 bg-gray-200 rounded w-4/6"></div>
                </div>
            </div>
        </div>
    );

    // 目录骨架屏组件
    const TocSkeleton = () => (
        <div className="animate-pulse space-y-4 p-6">
            <div className="h-6 bg-gray-200 rounded w-1/3"></div>
            <div className="space-y-3">
                {[1, 2, 3, 4, 5].map((i) => (
                    <div
                        key={i}
                        className="h-4 bg-gray-200 rounded"
                        style={{ width: `${Math.random() * 30 + 60}%` }}
                    ></div>
                ))}
            </div>
        </div>
    );

    const renderEventContent = () => {
        if (contentLoading) {
            return <p role="status" className="text-gray-500">正在加载详细内容…</p>;
        }

        if (!event || !event.content) {
            return (
                <div className="prose max-w-none">
                    <p className="text-gray-500">暂无详细内容</p>
                </div>
            );
        }

        return (
            <MarkdownRenderer content={event.content} isMobile={isMobileView} />
        );
    };

    const formatDate = (event: ITimelineEventWithContent) => {
        return `${event.year}年${event.month}月${event.day}日`;
    };

    const renderMobileView = () => {
        if (!event) return null;
        return (
            <div className="fixed inset-0 flex flex-col">
                {/* 返回按钮 */}
                <button
                    onClick={() => router.push('/timeline')}
                    className="fixed top-4 left-4 z-50 p-3 bg-white rounded-full shadow-lg hover:shadow-xl transition-shadow border border-gray-200"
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
                    className={`fixed top-0 left-0 right-0 bg-white z-10 transition-transform duration-300 ${isHeaderVisible ? "translate-y-0" : "-translate-y-full"
                        }`}
                >
                    <div className="p-4 border-b">
                        <h1 className="text-xl font-bold mb-3 text-center truncate px-12 text-gray-900">
                            {event.title}
                        </h1>
                        <div className="flex items-center justify-center gap-2 mb-4">
                            <span className="text-sm text-gray-600">
                                {formatDate(event)}
                            </span>
                            {event.location && (
                                <>
                                    <span className="text-gray-400">·</span>
                                    <span className="inline-flex items-center text-sm text-green-600">
                                        📍 {event.location}
                                    </span>
                                </>
                            )}
                        </div>

                        {/* 目录切换按钮 */}
                        {event.content && (
                            <>
                                <button
                                    onClick={() => setShowToc(!showToc)}
                                    className="flex items-center text-gray-600 hover:text-black mb-2"
                                >
                                    <svg
                                        className={`w-4 h-4 mr-2 transition-transform ${showToc ? "rotate-0" : "-rotate-90"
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

                                {/* 内容目录 */}
                                <div
                                    className={`bg-gray-50 rounded-lg overflow-hidden transition-all duration-300 ${showToc ? "max-h-64" : "max-h-0"
                                        }`}
                                >
                                    <div className="p-4">
                                        <div className="space-y-2 max-h-48 overflow-y-auto custom-scrollbar-thin">
                                            {headings.map(({ level, text }, index) => {
                                                    return (
                                                        <div
                                                            key={index}
                                                            className={`text-gray-700 hover:text-black cursor-pointer`}
                                                            style={{ paddingLeft: `${(level - 1) * 1}rem` }}
                                                            onClick={() => {
                                                                scrollToHeading(text);
                                                                setShowToc(false);
                                                            }}
                                                        >
                                                            {text}
                                                        </div>
                                                    );
                                                })}
                                        </div>
                                    </div>
                                </div>
                            </>
                        )}
                    </div>
                </div>

                {/* 事件内容 */}
                <div
                    className="flex-1 overflow-y-auto custom-scrollbar-thin pt-32 pb-20"
                    onScroll={(scrollEvent) => {
                        const top = scrollEvent.currentTarget.scrollTop;
                        const previous = scrollState.current;
                        const headerVisible = top < 100 || top <= previous.top;
                        previous.top = top;
                        if (headerVisible !== previous.headerVisible) {
                            previous.headerVisible = headerVisible;
                            setIsHeaderVisible(headerVisible);
                        }
                    }}
                >
                    <div className="p-4">
                        <div className="prose max-w-none">{renderEventContent()}</div>
                    </div>
                </div>
            </div>
        );
    };

    const renderDesktopView = () => {
        if (!event) return null;
        return (
            <div className="relative min-h-screen w-full">
                {/* 右侧固定目录 */}
                {event.content && (
                    <div
                        className={`fixed top-0 right-0 w-[20vw] h-screen bg-white shadow-lg transition-transform duration-300 ${showSidebar ? "translate-x-0" : "translate-x-full"
                            }`}
                    >
                        <div className="sticky top-0 h-screen overflow-y-auto custom-scrollbar-thin">
                            <div className="p-6 border-b flex items-center justify-between">
                                <h2 className="text-lg font-medium text-gray-900">目录</h2>
                                <button
                                    onClick={() => setShowSidebar(false)}
                                    className="text-gray-500 hover:text-gray-700"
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
                                    onClick={() => router.push('/timeline')}
                                    className="flex items-center text-sm text-gray-600 hover:text-blue-600 transition-colors duration-150"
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
                                    返回时间轴
                                </button>
                            </div>
                            <nav className="p-6 space-y-1.5">
                                {headings.map(({ level, text }, index) => {
                                        return (
                                            <div
                                                key={index}
                                                className={`group flex items-center py-1.5 ${level === 1
                                                    ? "text-gray-900 font-medium"
                                                    : "text-gray-600"
                                                    } hover:text-blue-600 cursor-pointer text-sm transition-colors duration-150 ease-in-out`}
                                                style={{ paddingLeft: `${(level - 1) * 1}rem` }}
                                                onClick={() => {
                                                    scrollToHeading(text);
                                                }}
                                                title={text}
                                            >
                                                <span className="truncate">{text}</span>
                                            </div>
                                        );
                                    })}
                            </nav>
                        </div>
                    </div>
                )}

                {/* 主要内容区域 */}
                <div
                    className={`transition-[margin] duration-300 ${showSidebar && event.content ? "mr-[20vw]" : "mr-0"
                        } border-r h-screen overflow-y-auto custom-scrollbar-thin`}
                >
                    <div className="max-w-4xl mx-auto py-8 px-8 relative">
                        {!showSidebar && event.content && (
                            <button
                                onClick={() => setShowSidebar(true)}
                                className="fixed right-4 top-4 bg-white p-2 rounded-full shadow-lg text-gray-500 hover:text-gray-700 transition-colors duration-150"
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
                        <h1 className="text-4xl font-bold mb-6 text-gray-900">{event.title}</h1>
                        <div className="flex items-center gap-3 mb-4">
                            <span className="text-lg text-gray-600">
                                {formatDate(event)}
                            </span>
                            {event.location && (
                                <>
                                    <span className="text-gray-400">·</span>
                                    <span className="inline-flex items-center text-lg text-green-600">
                                        📍 {event.location}
                                    </span>
                                </>
                            )}
                        </div>
                        <div className="text-lg text-gray-700 mb-8 leading-relaxed">{event.description}</div>
                        {renderEventContent()}
                    </div>
                </div>
            </div>
        );
    };

    if (loading) {
        return (
            <div className="min-h-screen w-full">
                {isMobileView ? (
                    // 移动端骨架屏
                    <div className="fixed inset-0 flex flex-col">
                        <div className="fixed top-0 left-0 right-0 bg-white z-10">
                            <div className="p-4 border-b">
                                <div className="animate-pulse">
                                    <div className="h-8 bg-gray-200 rounded w-3/4 mx-auto mb-4"></div>
                                    <div className="h-4 bg-gray-200 rounded w-1/2 mx-auto mb-2"></div>
                                </div>
                            </div>
                        </div>
                        <div className="flex-1 overflow-y-auto custom-scrollbar-thin pt-32 pb-20">
                            <div className="p-4">
                                <EventSkeleton />
                            </div>
                        </div>
                    </div>
                ) : (
                    // 桌面端骨架屏
                    <div className="relative min-h-screen w-full">
                        <div className="max-w-4xl mx-auto py-8 px-8">
                            <EventSkeleton />
                        </div>
                    </div>
                )}
            </div>
        );
    }

    if (!event) {
        return (
            <div className="flex items-center justify-center h-full text-gray-500">
                时间轴事件不存在
            </div>
        );
    }

    return (
        <div className="min-h-screen w-full">
            {isMobileView ? renderMobileView() : renderDesktopView()}
        </div>
    );
} 
