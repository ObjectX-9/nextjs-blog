'use client';
import { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import Image from 'next/image';

interface ImagePreviewProps {
    src: string;
    alt: string;
    onClose: () => void;
}

interface ImagePreviewHookProps {
    enableImagePreview?: boolean;
    containerRef: React.RefObject<HTMLElement>;
    content?: string;
}

// 图片预览弹窗组件
export const ImagePreview = ({
    src,
    alt,
    onClose
}: ImagePreviewProps) => {
    const [failedSrc, setFailedSrc] = useState<string>();
    const [loadedSrc, setLoadedSrc] = useState<string>();
    const dialogRef = useRef<HTMLDialogElement>(null);

    useLayoutEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;
        dialog.showModal();
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        return () => {
            dialog.close();
            document.body.style.overflow = previousOverflow;
        };
    }, []);

    return (
        <dialog
            ref={dialogRef}
            aria-label="图片预览"
            className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none border-0 p-0 z-50 flex items-center justify-center bg-black bg-opacity-80 backdrop-blur-sm backdrop:bg-transparent"
            onCancel={(event) => {
                event.preventDefault();
                onClose();
            }}
            onClick={onClose}
        >
            <div className="relative w-full h-full max-w-4xl max-h-[90dvh] flex items-center justify-center p-4">
                {/* 关闭按钮 */}
                <button
                    className="absolute top-4 right-4 grid size-11 place-items-center text-white bg-black bg-opacity-50 rounded-full z-10 hover:bg-opacity-70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black motion-reduce:transition-none"
                    onClick={onClose}
                    aria-label="关闭图片预览"
                >
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="24"
                        height="24"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    >
                        <line x1="18" y1="6" x2="6" y2="18"></line>
                        <line x1="6" y1="6" x2="18" y2="18"></line>
                    </svg>
                </button>

                {/* 图片容器 */}
                <div className="relative w-full h-full">
                    {failedSrc !== src && loadedSrc !== src && (
                        <p role="status" className="pointer-events-none absolute inset-0 grid place-items-center px-4 text-center text-sm text-white/80">
                            正在加载图片
                        </p>
                    )}
                    {failedSrc === src ? (
                        <p role="status" className="grid h-full place-items-center px-4 text-center text-sm text-white/80">
                            图片暂时无法加载
                        </p>
                    ) : <Image
                        src={src}
                        alt={alt}
                        fill
                        sizes="(min-width: 896px) 864px, calc(100vw - 32px)"
                        className="object-contain"
                        onClick={(e) => e.stopPropagation()}
                        onLoad={() => {
                            setLoadedSrc(src);
                            setFailedSrc(undefined);
                        }}
                        onError={() => setFailedSrc(src)}
                        priority
                    />}
                </div>

                {/* 图片信息 */}
                {alt && (
                    <div className="absolute bottom-4 left-4 right-4 text-center">
                        <div
                            role="region"
                            aria-label="图片说明"
                            tabIndex={0}
                            onClick={(event) => event.stopPropagation()}
                            className="max-h-[30dvh] overflow-y-auto overscroll-contain bg-black bg-opacity-50 text-white px-4 py-2 rounded-lg text-sm [overflow-wrap:anywhere] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                        >
                            {alt}
                        </div>
                    </div>
                )}

                {/* 操作提示 */}
                <div className="absolute top-4 left-4 text-white bg-black bg-opacity-50 rounded-lg px-3 py-1 text-sm">
                    ESC 键关闭
                </div>
            </div>
        </dialog>
    );
};

// 图片预览钩子函数
export const useImagePreview = ({
    enableImagePreview = true,
    containerRef
}: ImagePreviewHookProps) => {
    const [previewImage, setPreviewImage] = useState<{ src: string; alt: string } | null>(null);

    useEffect(() => {
        if (!enableImagePreview || !containerRef.current) return;

        const handleImageClick = (event: Event) => {
            const target = event.target as HTMLElement;
            if (target.tagName === 'IMG') {
                const img = target as HTMLImageElement;
                // 过滤掉小图标等不需要预览的图片
                if (img.width > 50 && img.height > 50) {
                    event.preventDefault();
                    setPreviewImage({
                        src: img.src,
                        alt: img.alt || '图片预览'
                    });
                }
            }
        };

        const handleMouseOver = (event: Event) => {
            const target = event.target as HTMLElement;
            if (target.tagName === 'IMG') {
                const img = target as HTMLImageElement;
                if (img.dataset.previewHoverReady === 'true') return;
                if (img.width > 50 && img.height > 50) {
                    img.classList.add(
                        'cursor-pointer',
                        'motion-safe:transition-[transform,opacity]',
                        'motion-safe:duration-200',
                        'motion-safe:hover:scale-[1.02]',
                        'hover:opacity-90',
                    );
                    img.dataset.previewHoverReady = 'true';
                }
            }
        };

        const container = containerRef.current;
        container.addEventListener('click', handleImageClick);
        container.addEventListener('mouseover', handleMouseOver);

        return () => {
            container.removeEventListener('click', handleImageClick);
            container.removeEventListener('mouseover', handleMouseOver);
        };
    }, [enableImagePreview, containerRef]);

    const closePreview = useCallback(() => {
        setPreviewImage(null);
    }, []);

    return {
        previewImage,
        closePreview
    };
}; 
