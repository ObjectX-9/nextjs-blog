import React, { useLayoutEffect, useRef, useState } from 'react';
import Image from 'next/image';

interface ImageGalleryProps {
  images: string[];
  isMobile?: boolean;
}

/**
 * 图片预览组件，支持桌面端和移动端
 */
export const ImageGallery = React.memo(function ImageGallery({
  images,
  isMobile = false
}: ImageGalleryProps) {
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState(() => new Set<string>());
  const [previewFailed, setPreviewFailed] = useState(false);
  const [loadedPreview, setLoadedPreview] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const previewOpen = Boolean(previewImage && images?.length);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!previewOpen || !dialog) return;
    dialog.showModal();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
    };
  }, [previewOpen]);

  if (!images || images.length === 0) return null;

  const handleImageClick = (img: string) => {
    setPreviewFailed(false);
    setLoadedPreview(null);
    setPreviewImage(img);
  };

  const closePreview = () => {
    setPreviewImage(null);
  };

  return (
    <>
      <div
        className={`grid ${isMobile ? 'gap-1.5 mb-2' : 'gap-2 mb-3'} ${images.length === 1
            ? "grid-cols-1 " + (isMobile ? "max-w-lg" : "max-w-3xl")
            : images.length === 2
              ? "grid-cols-2 " + (isMobile ? "max-w-md" : "max-w-2xl")
              : "grid-cols-2 " + (isMobile ? "" : "sm:grid-cols-3") + " " + (isMobile ? "max-w-md" : "max-w-3xl")
          } mx-auto`}
      >
        {images.slice(0, 4).map((img, index) => (
          <button
            key={index}
            type="button"
            aria-label={`查看第 ${index + 1} 张图片`}
            className={`relative w-full ${images.length === 1
                ? isMobile
                  ? "min-h-[200px] max-h-[300px]"
                  : "min-h-[280px] sm:min-h-[320px] max-h-[400px]"
                : isMobile
                  ? "min-h-[140px] max-h-[200px]"
                  : "min-h-[160px] sm:min-h-[200px] max-h-[280px]"
              } cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500`}
            onClick={() => handleImageClick(img)}
          >
            {failedImages.has(img) ? (
              <span className="absolute inset-0 grid place-items-center rounded-lg bg-gray-100 px-3 text-center text-xs text-gray-600">
                缩略图暂不可用，点击查看图片
              </span>
            ) : (
              <Image
                src={img}
                alt={`Image ${index + 1}`}
                fill
                loading="lazy"
                className="rounded-lg object-contain"
                sizes={
                  images.length === 1
                    ? isMobile
                      ? "(max-width: 640px) 85vw, 500px"
                      : "(max-width: 640px) 90vw, (max-width: 1024px) 70vw, 800px"
                    : isMobile
                      ? "(max-width: 640px) 42vw, 250px"
                      : "(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 400px"
                }
                onError={() => setFailedImages((previous) => new Set(previous).add(img))}
              />
            )}
          </button>
        ))}
      </div>

      {/* 图片预览弹窗 */}
      {previewImage && (
        <dialog
          ref={dialogRef}
          aria-label="图片预览"
          className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none border-0 p-0 z-50 flex items-center justify-center bg-black bg-opacity-80 backdrop:bg-transparent"
          onCancel={(event) => {
            event.preventDefault();
            closePreview();
          }}
          onClick={closePreview}
        >
          <div className="relative w-full h-full max-w-4xl max-h-[90dvh] flex items-center justify-center p-4">
            <button
              aria-label="关闭图片预览"
              className="absolute top-4 right-4 grid size-11 place-items-center text-white bg-black bg-opacity-50 rounded-full z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              onClick={closePreview}
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
            <div className="relative w-full h-full">
              {!previewFailed && loadedPreview !== previewImage && (
                <p role="status" className="pointer-events-none absolute inset-0 grid place-items-center px-4 text-center text-sm text-white/80">
                  正在加载图片
                </p>
              )}
              {previewFailed ? (
                <p role="status" className="grid h-full place-items-center px-4 text-center text-sm text-white/80">
                  图片暂时无法加载
                </p>
              ) : (
                <Image
                  src={previewImage}
                  alt="预览图片"
                  fill
                  priority
                  sizes="(min-width: 896px) 864px, calc(100vw - 32px)"
                  className="object-contain"
                  onClick={(e) => e.stopPropagation()}
                  onLoad={() => setLoadedPreview(previewImage)}
                  onError={() => setPreviewFailed(true)}
                />
              )}
            </div>
          </div>
        </dialog>
      )}
    </>
  );
});

export default ImageGallery;
