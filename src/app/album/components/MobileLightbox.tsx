import { useState } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, Info, X } from 'lucide-react';
import type { CustomLightboxProps } from './CustomLightbox';
import { usePreviewThumbnail } from './usePreviewThumbnail';
import PhotoCanvas from './PhotoCanvas';

const PhotoInfo = dynamic(() => import('./PhotoInfo'), {
    loading: () => <p role="status" className="p-4 text-sm text-white/80">正在加载照片信息…</p>,
});

const controlClass = 'grid h-11 w-11 shrink-0 place-items-center rounded-md text-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white disabled:opacity-30';

export default function MobileLightbox({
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
}: CustomLightboxProps) {
    const [showInfo, setShowInfo] = useState(false);
    const { thumbnailsRef, fallbackSrc, selectPhoto } = usePreviewThumbnail(photos, currentIndex, onIndexChange, onNextPage, photoGridRef, thumbnailSrc);
    const currentPhoto = photos[currentIndex];
    const thumbnailStart = Math.max(0, Math.min(currentIndex - 2, photos.length - 5));

    if (!isOpen || !currentPhoto) return null;

    const step = (offset: number) => selectPhoto(currentIndex + offset);

    return (
        <div className="fixed inset-0 flex flex-col bg-neutral-950 text-white">
            <header className="flex items-center gap-3 border-b border-white/10 px-3 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
                <button type="button" className={controlClass} onClick={onClose} aria-label="关闭预览">
                    <X size={22} aria-hidden="true" />
                </button>
                <div className="min-w-0 flex-1 text-center">
                    <p className="truncate text-sm font-medium">{currentPhoto.title || '照片预览'}</p>
                    {currentPhoto.location && <p className="truncate text-xs text-white/70">{currentPhoto.location}</p>}
                </div>
                <button
                    type="button"
                    className={`${controlClass} ${showInfo ? 'bg-white/10' : ''}`}
                    onClick={() => setShowInfo((visible) => !visible)}
                    aria-label="照片信息"
                    aria-expanded={showInfo}
                >
                    <Info size={21} aria-hidden="true" />
                </button>
            </header>

            {showInfo && (
                <div className="min-h-0 flex-1">
                    <PhotoInfo photo={currentPhoto} variant="sidebar" />
                </div>
            )}
            <div className={showInfo ? 'hidden' : 'relative flex min-h-0 flex-1 flex-col'}>
                <div className="flex min-h-0 flex-1 px-2 py-2">
                    <PhotoCanvas
                        key={`${currentIndex}-${currentPhoto.src}`}
                        photo={currentPhoto}
                        thumbnailSrc={fallbackSrc}
                        onSwipe={step}
                    />
                </div>

                {moreStatus === 'loading' && (
                    <p role="status" className="pointer-events-none absolute left-1/2 top-2 z-10 -translate-x-1/2 rounded-md bg-black/75 px-3 py-2 text-center text-xs text-white">
                        正在加载更多照片…
                    </p>
                )}
                {moreStatus === 'error' && (
                    <div className="absolute left-1/2 top-2 z-10 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-md bg-black/75 px-3 text-xs">
                        <p role="alert">更多照片加载失败。</p>
                        <button type="button" onClick={onRetryMore} className="min-h-11 rounded-md px-2 underline hover:bg-white/10">
                            重试加载
                        </button>
                    </div>
                )}

                {(total > 1 || moreStatus) && (
                    <footer className="shrink-0 border-t border-white/10 bg-neutral-900/60 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-1">
                        <div className="mx-auto flex max-w-sm items-center justify-between">
                            <button type="button" className={controlClass} onClick={() => step(-1)} disabled={currentIndex === 0} aria-label="上一张">
                                <ChevronLeft size={22} aria-hidden="true" />
                            </button>
                            <p className="text-xs tabular-nums text-white/80" aria-live="polite">
                                {currentIndex + 1} / {total}
                            </p>
                            <button type="button" className={controlClass} onClick={() => step(1)} disabled={currentIndex === photos.length - 1 && !moreStatus} aria-label="下一张">
                                <ChevronRight size={22} aria-hidden="true" />
                            </button>
                        </div>
                        <div ref={thumbnailsRef} className="flex justify-center gap-1.5">
                            {photos.slice(thumbnailStart, thumbnailStart + 5).map((photo, offset) => {
                                const index = thumbnailStart + offset;
                                const selected = index === currentIndex;
                                return (
                                    <button
                                        key={photo._id || index}
                                        type="button"
                                        data-photo-index={index}
                                        aria-current={selected}
                                        aria-label={photo.title || `第 ${index + 1} 张照片`}
                                        className={`relative h-11 w-11 overflow-hidden rounded-md border-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${selected ? 'border-white' : 'border-transparent opacity-65 hover:opacity-100'}`}
                                        onClick={() => selectPhoto(index)}
                                    >
                                        <Image src={photo.src} alt="" fill sizes="44px" fetchPriority="low" className="object-cover" />
                                    </button>
                                );
                            })}
                        </div>
                    </footer>
                )}
            </div>
        </div>
    );
}
