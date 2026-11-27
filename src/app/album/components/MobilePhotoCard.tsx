import { memo } from 'react';
import Image from 'next/image';
import type { IPhoto } from '@/app/model/photo';

interface PhotoCardProps {
    photo: IPhoto;
    index: number;
    eager: boolean;
}

const thumbnailSizes = [
    '(max-width: 639px) calc(50vw - 16px)',
    '(max-width: 767px) calc(50vw - 28px)',
    '(max-width: 1023px) calc(33.33vw - 24px)',
    '(max-width: 1199px) calc(33.33vw - 112px)',
    '(max-width: 1279px) calc(25vw - 87px)',
    '(max-width: 1599px) calc(25vw - 99px)',
    '(max-width: 2039px) calc(20vw - 81px)',
    '327px',
].join(', ');

function PhotoCard({ photo, index, eager }: PhotoCardProps) {
    const hasDimensions = photo.width > 0 && photo.height > 0;
    const width = hasDimensions ? photo.width : 4;
    const height = hasDimensions ? photo.height : 3;
    const caption = photo.title || photo.location;

    return (
        <button
            type="button"
            data-photo-index={index}
            aria-label={`查看照片：${caption || `第 ${index + 1} 张`}`}
            className={`group relative mb-2 block w-full overflow-hidden rounded-xl bg-stone-100 text-left last:mb-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-800 md:mb-3 ${hasDimensions ? '[content-visibility:auto]' : ''}`}
            style={hasDimensions ? { aspectRatio: `${width} / ${height}` } : undefined}
        >
            <Image
                src={photo.src}
                alt=""
                width={width}
                height={height}
                sizes={thumbnailSizes}
                priority={index === 0}
                loading={eager ? 'eager' : undefined}
                className={`block w-full motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-[1.025] ${hasDimensions ? 'absolute inset-0 h-full object-contain' : 'h-auto'}`}
            />
            {caption && (
                <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-2.5 pb-2 pt-5 text-white motion-safe:transition-opacity lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-visible:opacity-100 lg:[@media(hover:none)]:opacity-100">
                    <span className="block truncate text-xs font-medium sm:text-sm">{caption}</span>
                    {photo.title && photo.location && (
                        <span className="hidden truncate pt-0.5 text-xs text-white/90 sm:block">{photo.location}</span>
                    )}
                </span>
            )}
        </button>
    );
}

export default memo(PhotoCard);
