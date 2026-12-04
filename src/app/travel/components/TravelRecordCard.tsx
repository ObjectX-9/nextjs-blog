import Image from "next/image";
import { ITravelRecord } from "@/app/model/travel";
import { useLayoutEffect, useRef, useState } from "react";
import { DouyinVideoPlayer } from "@/components/DouyinVideoPreview";
import DeferredVideo from "@/components/DeferredVideo";

interface TravelRecordCardProps {
    record: ITravelRecord;
}

export function TravelRecordCard({ record }: TravelRecordCardProps) {
    const [expandedImages, setExpandedImages] = useState<number | null>(null);
    const [previewResult, setPreviewResult] = useState<{ url?: string; failed: boolean }>();
    const previewSrc = record.images?.[expandedImages ?? -1]?.url;
    const imageModalRef = useRef<HTMLDialogElement>(null);
    const imageModalOpen = expandedImages !== null && Boolean(record.images?.[expandedImages]);

    useLayoutEffect(() => {
        const modal = imageModalRef.current;
        if (!imageModalOpen || !modal) return;
        modal.showModal();
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            modal.close();
            document.body.style.overflow = previousOverflow;
        };
    }, [imageModalOpen]);

    const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('zh-CN', {
            month: 'long',
            day: 'numeric',
            weekday: 'short'
        });
    };

    const getDayOfMonth = (dateString: string) => {
        const date = new Date(dateString);
        return date.getDate();
    };

    const closeImageModal = () => {
        setExpandedImages(null);
        setPreviewResult(undefined);
    };

    const renderStars = (rating: number) => {
        return Array.from({ length: 5 }, (_, index) => (
            <span key={index} className={index < rating ? "text-yellow-400" : "text-gray-300"}>
                ⭐
            </span>
        ));
    };

    return (
        <div className="relative">
            {/* Timeline line */}
            <div className="absolute left-6 top-0 bottom-0 w-0.5 bg-gray-200"></div>

            {/* Date circle */}
            <div className="absolute left-3 top-6 w-6 h-6 bg-black rounded-full flex items-center justify-center text-white text-xs font-bold z-10">
                {getDayOfMonth(record.date)}
            </div>

            {/* Card content */}
            <div className="ml-16 min-w-0 bg-white rounded-lg shadow-sm border border-gray-100 p-4 hover:shadow-md transition-shadow [overflow-wrap:anywhere] motion-reduce:transition-none">
                {/* Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                    <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-3 flex-wrap">
                            <h3 className="text-lg font-semibold text-gray-900 mb-1">
                                {record.title}
                            </h3>
                            {record.destination && (
                                <div className="flex max-w-full items-center bg-blue-100 text-blue-700 px-2 py-1 rounded-full text-xs">
                                    📍 {record.destination}
                                </div>
                            )}
                            {record.rating && record.rating > 0 && (
                                <div className="flex items-center bg-yellow-100 text-yellow-700 px-2 py-1 rounded-full text-xs whitespace-nowrap">
                                    {renderStars(record.rating)}
                                </div>
                            )}
                        </div>
                        <p className="text-sm text-gray-500">
                            {formatDate(record.date)}
                        </p>
                    </div>
                    {record.isAdminOnly && (
                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-orange-100 text-orange-800">
                            🔒 管理员可见
                        </span>
                    )}
                </div>

                {/* Travel Info */}
                {(record.weather || record.companions?.length || record.transportation || record.cost) && (
                    <div className="mb-3 flex flex-wrap gap-3 text-sm text-gray-600">
                        {record.weather && (
                            <div className="flex items-center gap-1">
                                <span>🌤️</span>
                                <span>{record.weather}</span>
                            </div>
                        )}
                        {record.companions && record.companions.length > 0 && (
                            <div className="flex items-center gap-1">
                                <span>👥</span>
                                <span>{record.companions.join(', ')}</span>
                            </div>
                        )}
                        {record.transportation && (
                            <div className="flex items-center gap-1">
                                <span>🚗</span>
                                <span>{record.transportation}</span>
                            </div>
                        )}
                        {record.cost && (
                            <div className="flex items-center gap-1">
                                <span>💰</span>
                                <span>¥{record.cost}</span>
                            </div>
                        )}
                    </div>
                )}

                {/* Description */}
                <div className="text-gray-700 mb-4 leading-relaxed">
                    {record.description}
                </div>

                {/* Images Grid */}
                {record.images && record.images.length > 0 && (
                    <div className="mb-4">
                        {record.images.length === 1 ? (
                            // Single image - adaptive size display
                            <button
                                type="button"
                                aria-label="查看旅行图片"
                                className="relative w-full max-w-2xl mx-auto overflow-hidden rounded-lg bg-gray-50 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500"
                                onClick={() => setExpandedImages(0)}
                            >
                                <Image
                                    src={record.images[0].url}
                                    alt={record.images[0].caption || record.title}
                                    width={800}
                                    height={600}
                                    className="w-full h-auto object-contain motion-safe:hover:scale-105 motion-safe:transition-transform motion-safe:duration-300 max-h-[60vh]"
                                    sizes="(max-width: 801px) calc(100vw - 130px), 672px"
                                    style={{ objectFit: 'contain' }}
                                />
                            </button>
                        ) : record.images.length === 2 ? (
                            // Two images - side by side with better aspect ratio
                            <div className="grid grid-cols-2 gap-3">
                                {record.images.map((image, index) => (
                                    <button
                                        key={index}
                                        type="button"
                                        aria-label={`查看第 ${index + 1} 张旅行图片`}
                                        className="relative aspect-[4/3] overflow-hidden rounded-lg bg-gray-50 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500"
                                        onClick={() => setExpandedImages(index)}
                                    >
                                        <Image
                                            src={image.url}
                                            alt={image.caption || record.title}
                                            fill
                                            className="object-cover motion-safe:hover:scale-105 motion-safe:transition-transform motion-safe:duration-300"
                                            sizes="(max-width: 927px) calc(50vw - 71px), (min-width: 1024px) and (max-width: 1167px) calc(50vw - 191px), 393px"
                                        />
                                    </button>
                                ))}
                            </div>
                        ) : (
                            // Three or more images - responsive grid
                            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                                {record.images.slice(0, 6).map((image, index) => (
                                    <button
                                        key={index}
                                        type="button"
                                        aria-label={`查看第 ${index + 1} 张旅行图片`}
                                        className="relative aspect-square overflow-hidden rounded-lg bg-gray-50 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500"
                                        onClick={() => setExpandedImages(index)}
                                    >
                                        <Image
                                            src={image.url}
                                            alt={image.caption || record.title}
                                            fill
                                            className="object-cover motion-safe:hover:scale-105 motion-safe:transition-transform motion-safe:duration-300"
                                            sizes="(max-width: 767px) calc(50vw - 69px), (max-width: 927px) calc(33.33vw - 49px), (min-width: 1024px) and (max-width: 1167px) calc(33.33vw - 129px), 261px"
                                        />
                                        {/* Show +N overlay for excess images */}
                                        {index === 5 && record.images && record.images.length > 6 && (
                                            <span className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center">
                                                <span className="text-white text-lg font-semibold">
                                                    +{record.images.length - 6}
                                                </span>
                                            </span>
                                        )}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* Videos */}
                {record.videos && record.videos.length > 0 && (
                    <div className="mb-4">
                        <div className={`grid gap-3 ${record.videos.length === 1
                            ? "grid-cols-1"
                            : "grid-cols-1 md:grid-cols-2"
                            }`}>
                            {record.videos.map((video, index) => (
                                video.isDouyin ? (
                                    <DouyinVideoPlayer key={index} url={video.url} title={video.title} thumbnail={video.thumbnail} />
                                ) : (
                                    <div key={index} className="relative aspect-video overflow-hidden rounded-lg bg-gray-50 shadow-sm">
                                        <DeferredVideo
                                            src={video.url}
                                            controls
                                            className="w-full h-full object-cover"
                                            poster={video.thumbnail}
                                        >
                                            您的浏览器不支持视频播放
                                        </DeferredVideo>
                                        {video.title && (
                                            <div className="pointer-events-none absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/50 to-transparent p-2">
                                                <p className="text-white text-sm font-medium">{video.title}</p>
                                            </div>
                                        )}
                                    </div>
                                )
                            ))}
                        </div>
                    </div>
                )}

                {/* Tags */}
                {record.tags && record.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                        {record.tags.map((tag, index) => (
                            <span
                                key={index}
                                className="inline-block max-w-full bg-gray-100 text-gray-600 px-2 py-1 rounded-full text-xs"
                            >
                                #{tag}
                            </span>
                        ))}
                    </div>
                )}
            </div>

            {/* Image Modal */}
            {expandedImages !== null && record.images && record.images[expandedImages] && (
                <dialog
                    ref={imageModalRef}
                    aria-label="旅行图片预览"
                    className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none border-0 bg-black bg-opacity-90 flex items-center justify-center z-50 p-4 backdrop:bg-transparent"
                    onCancel={(event) => {
                        event.preventDefault();
                        closeImageModal();
                    }}
                    onClick={closeImageModal}
                >
                    <div className="relative min-w-0 max-w-4xl max-h-full overflow-y-auto overscroll-contain custom-scrollbar-thin">
                        <button
                            onClick={closeImageModal}
                            aria-label="关闭图片预览"
                            className="fixed top-4 right-4 grid size-11 place-items-center rounded-full bg-black/50 text-white text-xl font-bold hover:text-gray-300 z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                        >
                            ✕
                        </button>
                        {previewResult?.url !== previewSrc && (
                            <p role="status" className="pointer-events-none absolute inset-0 grid place-items-center px-4 text-center text-sm text-white/80">正在加载图片</p>
                        )}
                        {previewResult?.url === previewSrc && previewResult?.failed ? (
                            <p role="status" className="grid min-h-48 w-[800px] max-w-full place-items-center p-6 text-center text-sm text-white/80">图片暂时无法加载</p>
                        ) : <Image
                            src={record.images[expandedImages].url}
                            alt={record.images[expandedImages].caption || record.title}
                            width={800}
                            height={600}
                            className="max-w-full max-h-[80dvh] object-contain rounded-lg"
                            sizes="(min-width: 832px) 800px, calc(100vw - 32px)"
                            onLoad={() => setPreviewResult({ url: previewSrc, failed: false })}
                            onError={() => setPreviewResult({ url: previewSrc, failed: true })}
                        />}
                        {record.images[expandedImages].caption && (
                            <p onClick={(event) => event.stopPropagation()} className="text-white text-center mt-4 text-sm [overflow-wrap:anywhere]">
                                {record.images[expandedImages].caption}
                            </p>
                        )}

                        {/* Navigation arrows for multiple images */}
                        {record.images.length > 1 && (
                            <>
                                <button
                                    aria-label="上一张图片"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setExpandedImages(expandedImages > 0 ? expandedImages - 1 : (record.images?.length || 1) - 1);
                                    }}
                                    className="absolute left-4 top-1/2 -translate-y-1/2 text-white text-2xl font-bold hover:text-gray-300 bg-black bg-opacity-50 rounded-full size-11 flex items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                                >
                                    ‹
                                </button>
                                <button
                                    aria-label="下一张图片"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setExpandedImages((expandedImages + 1) % (record.images?.length || 1));
                                    }}
                                    className="absolute right-4 top-1/2 -translate-y-1/2 text-white text-2xl font-bold hover:text-gray-300 bg-black bg-opacity-50 rounded-full size-11 flex items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                                >
                                    ›
                                </button>
                                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex max-w-full flex-wrap justify-center gap-1">
                                    {record.images.map((_, index) => (
                                        <button
                                            key={index}
                                            aria-label={`查看第 ${index + 1} 张图片`}
                                            aria-pressed={index === expandedImages}
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setExpandedImages(index);
                                            }}
                                            className="grid size-6 shrink-0 place-items-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
                                        >
                                            <span aria-hidden="true" className={`size-2 rounded-full ${index === expandedImages ? 'bg-white' : 'bg-white/50'}`} />
                                        </button>
                                    ))}
                                </div>
                            </>
                        )}
                    </div>
                </dialog>
            )}
        </div>
    );
} 
