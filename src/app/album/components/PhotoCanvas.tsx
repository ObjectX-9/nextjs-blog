import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type TouchEvent } from 'react';
import { getImageProps } from 'next/image';
import { LoaderCircle, RotateCcw } from 'lucide-react';
import type { IPhoto } from '@/app/model/photo';

const FIT = { scale: 1, x: 0, y: 0 };
const MAX_PREVIEW_WIDTH = 960;
type ZoomMode = 'fit' | 'zoomed' | 'pannable';

function touchCenter(touches: TouchEvent['touches']) {
    const first = touches[0];
    const second = touches[1];
    return {
        x: (first.clientX + second.clientX) / 2,
        y: (first.clientY + second.clientY) / 2,
        distance: Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY),
    };
}

function PhotoCanvas({ photo, thumbnailSrc, onClose, onSwipe }: {
    photo: IPhoto;
    thumbnailSrc?: string;
    onClose?: () => void;
    onSwipe?: (offset: number) => void;
}) {
    const viewportRef = useRef<HTMLDivElement>(null);
    const imageLayerRef = useRef<HTMLDivElement>(null);
    const imageRef = useRef<HTMLImageElement>(null);
    const zoomLabelRef = useRef<HTMLSpanElement>(null);
    const transformRef = useRef(FIT);
    const dimensions = useRef({
        imageWidth: 0,
        imageHeight: 0,
        viewportWidth: 0,
        viewportHeight: 0,
        centerX: 0,
        centerY: 0,
    });
    const renderedZoom = useRef<{ percent: number; mode: ZoomMode }>({ percent: 100, mode: 'fit' });
    const frame = useRef<number | null>(null);
    const drag = useRef<{ id?: number; x: number; y: number } | null>(null);
    const pinch = useRef<ReturnType<typeof touchCenter> | null>(null);
    const lastTap = useRef<{ time: number; x: number; y: number } | null>(null);
    const swipeStart = useRef<{ x: number; y: number } | null>(null);
    const [previewWidth, setPreviewWidth] = useState(0);
    const [zoomMode, setZoomMode] = useState<ZoomMode>('fit');
    const [imageStatus, setImageStatus] = useState<'loading' | 'ready' | 'error'>('loading');
    const [useOriginalAsPreview, setUseOriginalAsPreview] = useState(false);
    const [originalStatus, setOriginalStatus] = useState<'idle' | 'loading' | 'ready' | 'failed'>('idle');
    const [dragging, setDragging] = useState(false);
    const { src, width, height, title } = photo;
    const alt = title || '照片';
    const aspectRatio = Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0
        ? width / height : undefined;

    const preview = useMemo(() => {
        if (!previewWidth) return;

        try {
            const { props } = getImageProps({
                src,
                alt,
                width: previewWidth,
                height: aspectRatio ? Math.max(1, Math.round(previewWidth / aspectRatio)) : previewWidth,
                loading: 'eager',
            });
            return props.srcSet ? props : undefined;
        } catch {
            // The original may be served by a host outside the optimizer configuration.
            return undefined;
        }
    }, [src, alt, aspectRatio, previewWidth]);
    const displayedPreview = useOriginalAsPreview ? undefined : preview;
    const hasPreview = Boolean(displayedPreview);

    const applyTransform = useCallback((next: typeof FIT) => {
        const { imageWidth, imageHeight, viewportWidth, viewportHeight } = dimensions.current;
        const maxX = Math.max(0, (imageWidth * next.scale - viewportWidth) / 2);
        const maxY = Math.max(0, (imageHeight * next.scale - viewportHeight) / 2);
        const x = Math.max(-maxX, Math.min(maxX, next.x));
        const y = Math.max(-maxY, Math.min(maxY, next.y));
        const current = transformRef.current;
        if (current.scale === next.scale && current.x === x && current.y === y) return;

        transformRef.current = { scale: next.scale, x, y };
        if (frame.current === null) {
            frame.current = requestAnimationFrame(() => {
                frame.current = null;
                const imageLayer = imageLayerRef.current;
                if (!imageLayer) return;

                const { scale, x, y } = transformRef.current;
                imageLayer.style.transform = scale === 1 ? '' : `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
                const percent = Math.round(scale * 100);
                const mode = scale === 1 ? 'fit' : percent > 100 ? 'pannable' : 'zoomed';
                const rendered = renderedZoom.current;
                if (rendered.percent !== percent && zoomLabelRef.current) {
                    zoomLabelRef.current.textContent = String(percent);
                }
                if (rendered.mode !== mode) setZoomMode(mode);
                rendered.percent = percent;
                rendered.mode = mode;
            });
        }
    }, []);

    const refreshDimensions = useCallback(() => {
        const image = imageRef.current;
        const viewport = viewportRef.current;
        if (!image || !viewport) return;

        const rect = viewport.getBoundingClientRect();
        const imageWidth = image.offsetWidth;
        const imageHeight = image.offsetHeight;
        dimensions.current = {
            imageWidth,
            imageHeight,
            viewportWidth: viewport.clientWidth,
            viewportHeight: viewport.clientHeight,
            centerX: rect.left + rect.width / 2,
            centerY: rect.top + rect.height / 2,
        };
        applyTransform(transformRef.current);
    }, [applyTransform]);

    useLayoutEffect(() => {
        const viewport = viewportRef.current;
        if (!viewport) return;

        const measure = () => {
            const { clientWidth, clientHeight } = viewport;
            if (!clientWidth || !clientHeight) return;

            const fittedWidth = aspectRatio ? Math.min(clientWidth, clientHeight * aspectRatio, width) : clientWidth;
            const targetWidth = Math.max(1, Math.ceil(Math.min(fittedWidth, MAX_PREVIEW_WIDTH)));
            setPreviewWidth((previous) => Math.max(previous, targetWidth));
            refreshDimensions();
        };

        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(viewport);
        return () => observer.disconnect();
    }, [aspectRatio, refreshDimensions, width]);

    const zoomAt = useCallback((scale: number, x: number, y: number, fromX = x, fromY = y) => {
        if (!imageRef.current?.naturalWidth) return;

        const nextScale = Math.min(5, Math.max(0.1, scale));
        if (Math.abs(nextScale - 1) < 0.01) {
            applyTransform(FIT);
            return;
        }

        const { centerX, centerY } = dimensions.current;
        const current = transformRef.current;
        if (hasPreview && current.scale < 1.5 && nextScale >= 1.5) {
            setOriginalStatus((status) => status === 'idle' ? 'loading' : status);
        }
        const ratio = nextScale / current.scale;
        applyTransform({
            scale: nextScale,
            x: x - centerX - (fromX - centerX - current.x) * ratio,
            y: y - centerY - (fromY - centerY - current.y) * ratio,
        });
    }, [applyTransform, hasPreview]);

    useEffect(() => {
        const viewport = viewportRef.current;
        if (!viewport) return;

        const onWheel = (event: WheelEvent) => {
            if (event.ctrlKey || event.metaKey || !event.deltaY) return;
            event.preventDefault();
            const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? dimensions.current.viewportHeight : 1;
            const delta = Math.max(-120, Math.min(120, event.deltaY * unit));
            zoomAt(transformRef.current.scale * Math.exp(-delta * 0.002), event.clientX, event.clientY);
        };

        viewport.addEventListener('wheel', onWheel, { passive: false });
        return () => {
            viewport.removeEventListener('wheel', onWheel);
            if (frame.current !== null) {
                cancelAnimationFrame(frame.current);
                frame.current = null;
            }
        };
    }, [zoomAt]);

    const toggleZoom = (x: number, y: number) => {
        if (transformRef.current.scale === 1) zoomAt(2.5, x, y);
        else applyTransform(FIT);
    };

    const panTo = (x: number, y: number) => {
        const start = drag.current;
        if (!start) return;

        const current = transformRef.current;
        applyTransform({ ...current, x: current.x + x - start.x, y: current.y + y - start.y });
        drag.current = { ...start, x, y };
    };

    const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
        drag.current = null;
        pinch.current = null;
        swipeStart.current = null;
        if (event.touches.length === 2) {
            pinch.current = touchCenter(event.touches);
            lastTap.current = null;
        } else if (event.touches.length === 1) {
            const { clientX: x, clientY: y } = event.touches[0];
            if (onSwipe && transformRef.current.scale <= 1) swipeStart.current = { x, y };
            if (event.target !== imageRef.current) return;

            const now = Date.now();
            const previous = lastTap.current;
            if (previous && now - previous.time < 300 && Math.hypot(x - previous.x, y - previous.y) < 28) {
                toggleZoom(x, y);
                lastTap.current = null;
            } else {
                lastTap.current = { time: now, x, y };
            }
            if (transformRef.current.scale > 1) {
                drag.current = { x, y };
                swipeStart.current = null;
            }
        }
    };

    const handleTouchMove = (event: TouchEvent<HTMLDivElement>) => {
        lastTap.current = null;
        const previous = pinch.current;
        if (previous && event.touches.length === 2) {
            const center = touchCenter(event.touches);
            if (previous.distance > 0) {
                zoomAt(transformRef.current.scale * center.distance / previous.distance, center.x, center.y, previous.x, previous.y);
            }
            pinch.current = center;
        } else if (event.touches.length === 1) {
            const touch = event.touches[0];
            panTo(touch.clientX, touch.clientY);
        }
    };

    const handleTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
        const start = swipeStart.current;
        swipeStart.current = null;
        pinch.current = null;
        drag.current = null;
        if (event.touches.length === 2) {
            pinch.current = touchCenter(event.touches);
        } else if (event.touches.length === 1 && transformRef.current.scale > 1) {
            const { clientX: x, clientY: y } = event.touches[0];
            drag.current = { x, y };
        } else if (start && event.touches.length === 0 && event.changedTouches[0]) {
            const { clientX, clientY } = event.changedTouches[0];
            const dx = clientX - start.x;
            const dy = clientY - start.y;
            if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) onSwipe?.(dx < 0 ? 1 : -1);
        }
    };

    const cancelTouch = () => {
        pinch.current = null;
        drag.current = null;
        lastTap.current = null;
        swipeStart.current = null;
    };

    return (
        <div
            ref={viewportRef}
            className="relative flex min-h-0 flex-1 touch-none items-center justify-center overflow-hidden overscroll-contain [container-type:size]"
            onClick={(event) => {
                if (event.target === event.currentTarget) onClose?.();
            }}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onTouchCancel={cancelTouch}
        >
            <div
                ref={imageLayerRef}
                className="pointer-events-none relative shrink-0"
                style={aspectRatio ? { aspectRatio, width: `min(100cqw, calc(100cqh * ${aspectRatio}), ${width}px)` } : undefined}
            >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                    ref={imageRef}
                    alt={alt}
                    fetchPriority="high"
                    decoding="async"
                    draggable={false}
                    onLoad={() => {
                        refreshDimensions();
                        setImageStatus('ready');
                    }}
                    onError={() => {
                        if (displayedPreview) {
                            if (originalStatus === 'idle' || originalStatus === 'failed') setUseOriginalAsPreview(true);
                        } else {
                            setImageStatus('error');
                        }
                    }}
                    onDoubleClick={(event) => {
                        if ('pointerType' in event.nativeEvent && event.nativeEvent.pointerType === 'touch') return;
                        toggleZoom(event.clientX, event.clientY);
                    }}
                    onPointerDown={(event) => {
                        if (event.pointerType === 'touch' || event.button !== 0 || transformRef.current.scale <= 1) return;
                        event.currentTarget.setPointerCapture(event.pointerId);
                        drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
                        setDragging(true);
                    }}
                    onPointerMove={(event) => {
                        if (drag.current?.id === event.pointerId) panTo(event.clientX, event.clientY);
                    }}
                    onLostPointerCapture={() => {
                        drag.current = null;
                        setDragging(false);
                    }}
                    className={`pointer-events-auto block object-contain ${aspectRatio ? 'absolute inset-0 h-full w-full' : 'h-auto max-h-[100cqh] w-auto max-w-[100cqw]'} ${imageStatus === 'ready' ? '' : 'invisible'} ${originalStatus === 'ready' ? 'opacity-0' : ''}`}
                    style={{ cursor: dragging ? 'grabbing' : zoomMode === 'pannable' ? 'grab' : 'zoom-in' }}
                    sizes={displayedPreview?.sizes}
                    srcSet={displayedPreview?.srcSet}
                    src={previewWidth ? displayedPreview?.src ?? src : undefined}
                />
                {(originalStatus === 'loading' || originalStatus === 'ready') && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                        src={src}
                        alt=""
                        aria-hidden="true"
                        decoding="async"
                        draggable={false}
                        onLoad={() => setOriginalStatus('ready')}
                        onError={() => setOriginalStatus('failed')}
                        className={`absolute inset-0 h-full w-full object-contain ${originalStatus === 'ready' ? '' : 'invisible'}`}
                    />
                )}
            </div>
            {imageStatus !== 'ready' && thumbnailSrc && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={thumbnailSrc} alt="" aria-hidden="true" decoding="async" className="pointer-events-none absolute inset-0 m-auto h-full w-full object-contain" style={aspectRatio ? { maxWidth: width, maxHeight: height } : undefined} />
            )}
            {imageStatus !== 'ready' && (
                <p role="status" className={`pointer-events-none absolute flex items-center gap-2 text-sm text-white/80 ${thumbnailSrc ? 'bottom-3 rounded-md bg-neutral-950/90 px-3 py-2' : ''}`}>
                    {imageStatus === 'loading' && <LoaderCircle size={16} className="motion-safe:animate-spin" aria-hidden="true" />}
                    {imageStatus === 'loading' ? (thumbnailSrc ? '正在载入清晰预览…' : '正在加载照片…') : '这张照片暂时无法显示'}
                </p>
            )}
            <button
                type="button"
                hidden={zoomMode === 'fit' || imageStatus !== 'ready'}
                onClick={() => applyTransform(FIT)}
                aria-label="重置缩放"
                className="absolute bottom-3 right-3 z-10 min-h-11 items-center gap-2 rounded-md border border-white/20 bg-neutral-950/90 px-3 text-xs tabular-nums text-white hover:bg-neutral-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white [&:not([hidden])]:flex"
            >
                <RotateCcw size={14} aria-hidden="true" />
                <span><span ref={zoomLabelRef} />%</span>
            </button>
        </div>
    );
}

export default memo(PhotoCanvas);
