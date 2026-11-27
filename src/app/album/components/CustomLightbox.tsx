import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, Info, X } from 'lucide-react';
import type { IPhoto } from '@/app/model/photo';
import MobileLightbox from './MobileLightbox';
import PhotoCanvas from './PhotoCanvas';
import { usePreviewThumbnail } from './usePreviewThumbnail';

const PhotoInfo = dynamic(() => import('./PhotoInfo'), {
    loading: () => <p role="status" className="p-4 text-sm text-white/80">正在加载照片信息…</p>,
});

export interface CustomLightboxProps {
    photos: IPhoto[];
    total: number;
    currentIndex: number;
    photoGridRef: React.RefObject<HTMLDivElement>;
    thumbnailSrc?: string;
    isOpen: boolean;
    onClose: () => void;
    onIndexChange: (index: number) => void;
    onNextPage: () => void;
    moreStatus: 'loading' | 'error' | null;
    onRetryMore: () => void;
}

const MOBILE_QUERY = '(max-width: 768px)';
const controlClass = 'grid size-11 shrink-0 place-items-center rounded-md text-white/85 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white disabled:opacity-30 disabled:hover:bg-transparent';

const CustomLightbox: React.FC<CustomLightboxProps> = (props) => {
    const [isMobile, setIsMobile] = useState(() => window.matchMedia(MOBILE_QUERY).matches);
    const dialogRef = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        const query = window.matchMedia(MOBILE_QUERY);
        const update = () => setIsMobile(query.matches);
        query.addEventListener('change', update);
        return () => query.removeEventListener('change', update);
    }, []);

    useLayoutEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog || !props.isOpen) return;
        dialog.showModal();
        return () => dialog.close();
    }, [props.isOpen]);

    return (
        <dialog
            ref={dialogRef}
            aria-label="照片预览"
            className="m-0 h-full max-h-none w-full max-w-none bg-transparent p-0"
            onCancel={(event) => {
                event.preventDefault();
                props.onClose();
            }}
        >
            {isMobile ? <MobileLightbox {...props} /> : <DesktopLightbox {...props} />}
        </dialog>
    );
};

const DesktopLightbox: React.FC<CustomLightboxProps> = ({
    photos,
    total,
    currentIndex,
    photoGridRef,
    thumbnailSrc,
    isOpen,
    onClose,
    onIndexChange,
    onNextPage,
    moreStatus,
    onRetryMore,
}) => {
    const [showPhotoInfo, setShowPhotoInfo] = useState(false);
    const { thumbnailsRef, fallbackSrc, selectPhoto } = usePreviewThumbnail(photos, currentIndex, onIndexChange, onNextPage, photoGridRef, thumbnailSrc);
    const navigation = useRef({ currentIndex, selectPhoto });

    const currentPhoto = photos[currentIndex];
    const thumbnailStart = Math.max(0, Math.min(currentIndex - 3, photos.length - 7));
    const thumbnails = photos.slice(thumbnailStart, thumbnailStart + 7);

    useEffect(() => {
        navigation.current = { currentIndex, selectPhoto };
    }, [currentIndex, selectPhoto]);

    // 处理预览快捷键
    useEffect(() => {
        if (!isOpen) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            const { currentIndex, selectPhoto } = navigation.current;

            switch (e.key) {
                case 'ArrowLeft':
                    selectPhoto(currentIndex - 1);
                    break;
                case 'ArrowRight':
                    selectPhoto(currentIndex + 1);
                    break;
                case 'i':
                case 'I':
                    setShowPhotoInfo((visible) => !visible);
                    break;
            }
        };

        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [isOpen]);

    if (!isOpen || !currentPhoto) return null;

    const canGoNext = currentIndex < photos.length - 1 || moreStatus !== null;

    return (
        <div className="fixed inset-0 flex overflow-hidden bg-neutral-950 text-white">
            <section className="flex min-w-0 flex-1 flex-col" aria-label="照片画布">
                <header className="flex shrink-0 items-center justify-between gap-4 border-b border-white/10 px-5 py-2">
                    <div className="min-w-0">
                        <h2 className="truncate text-base font-medium">{currentPhoto.title || '照片预览'}</h2>
                        {currentPhoto.location && <p className="truncate text-xs text-white/65">{currentPhoto.location}</p>}
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                        <button
                            type="button"
                            className={`${controlClass} ${showPhotoInfo ? 'bg-white/10' : ''}`}
                            onClick={() => setShowPhotoInfo((visible) => !visible)}
                            aria-label="照片信息"
                            aria-expanded={showPhotoInfo}
                            title="照片信息 (I)"
                        >
                            <Info size={20} aria-hidden="true" />
                        </button>
                        <button type="button" className={controlClass} onClick={onClose} aria-label="关闭预览" title="关闭 (Esc)">
                            <X size={22} aria-hidden="true" />
                        </button>
                    </div>
                </header>

                <div className="relative flex min-h-0 flex-1 px-14 py-3">
                    <PhotoCanvas
                        key={`${currentIndex}-${currentPhoto.src}`}
                        photo={currentPhoto}
                        thumbnailSrc={fallbackSrc}
                        onClose={onClose}
                    />
                    {total > 1 && (
                        <>
                            <button
                                type="button"
                                className={`${controlClass} absolute left-1.5 top-1/2 -translate-y-1/2`}
                                disabled={currentIndex === 0}
                                onClick={() => selectPhoto(currentIndex - 1)}
                                aria-label="上一张"
                                title="上一张 (←)"
                            >
                                <ChevronLeft size={24} aria-hidden="true" />
                            </button>
                            <button
                                type="button"
                                className={`${controlClass} absolute right-1.5 top-1/2 -translate-y-1/2`}
                                disabled={!canGoNext}
                                onClick={() => selectPhoto(currentIndex + 1)}
                                aria-label="下一张"
                                title="下一张 (→)"
                            >
                                <ChevronRight size={24} aria-hidden="true" />
                            </button>
                        </>
                    )}
                </div>

                {(total > 1 || moreStatus) && (
                    <footer className="shrink-0 border-t border-white/10 bg-neutral-900/60 px-5 py-2">
                        <div className="flex min-h-11 items-center justify-between gap-3">
                            <p className="shrink-0 text-xs tabular-nums text-white/75" aria-live="polite">{currentIndex + 1} / {total}</p>
                            <div ref={thumbnailsRef} className="flex min-w-0 gap-1.5 overflow-x-auto p-1">
                                {thumbnails.map((photo, offset) => {
                                    const index = thumbnailStart + offset;
                                    const selected = index === currentIndex;

                                    return (
                                        <button
                                            key={photo._id || index}
                                            type="button"
                                            data-photo-index={index}
                                            aria-current={selected}
                                            aria-label={photo.title || `第 ${index + 1} 张照片`}
                                            className={`relative size-11 shrink-0 overflow-hidden rounded-md border-2 bg-neutral-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${selected ? 'border-white' : 'border-transparent opacity-65 hover:opacity-100'}`}
                                            onClick={() => selectPhoto(index)}
                                        >
                                            <Image src={photo.src} alt="" fill sizes="44px" fetchPriority="low" className="object-cover" />
                                        </button>
                                    );
                                })}
                            </div>
                            <p className="hidden shrink-0 text-xs text-white/65 xl:block">← → 切换 · 滚轮缩放</p>
                        </div>
                        {moreStatus === 'loading' && (
                            <p role="status" className="py-1 text-xs text-white/75">正在加载更多照片…</p>
                        )}
                        {moreStatus === 'error' && (
                            <div className="flex items-center gap-3 text-xs">
                                <p role="alert">更多照片加载失败。</p>
                                <button type="button" onClick={onRetryMore} className="min-h-11 rounded-md px-2 underline hover:bg-white/10">
                                    重试加载
                                </button>
                            </div>
                        )}
                    </footer>
                )}
            </section>

            {showPhotoInfo && (
                <aside aria-label="照片信息" className="w-[min(34vw,22rem)] shrink-0 overflow-hidden bg-neutral-900">
                    <PhotoInfo photo={currentPhoto} variant="sidebar" />
                </aside>
            )}
        </div>
    );
};

export default CustomLightbox;
