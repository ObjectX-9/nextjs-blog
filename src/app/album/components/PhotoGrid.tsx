import { memo, type ReactNode, type RefObject } from 'react';
import type { IPhoto } from '@/app/model/photo';
import { useDeviceDetection } from '@/hooks/useDeviceDetection';
import PhotoCard from './MobilePhotoCard';

interface PhotoGridProps {
    photos: IPhoto[];
    gridRef: RefObject<HTMLDivElement>;
    onPhotoClick: (index: number, thumbnailSrc?: string) => void;
    onPreviewIntent: () => void;
}

function PhotoGrid({ photos, gridRef, onPhotoClick, onPreviewIntent }: PhotoGridProps) {
    const below768 = useDeviceDetection(768);
    const below1200 = useDeviceDetection(1200);
    const below1600 = useDeviceDetection(1600);
    const below2048 = useDeviceDetection(2048);
    const columnCount = below768 ? 2 : below1200 ? 3 : below1600 ? 4 : below2048 ? 5 : 6;
    const columns = Array.from({ length: columnCount }, (): ReactNode[] => []);

    photos.forEach((photo, index) => {
        columns[index % columnCount].push(
            <PhotoCard
                key={photo._id || `${photo.src}-${index}`}
                photo={photo}
                index={index}
                eager={index < columnCount}
            />,
        );
    });

    return (
        <div
            ref={gridRef}
            className="grid items-start gap-2 md:gap-3"
            style={{ gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))` }}
            onClick={(event) => {
                if (!(event.target instanceof Element)) return;

                const card = event.target.closest<HTMLButtonElement>('button[data-photo-index]');
                if (!card || !event.currentTarget.contains(card)) return;

                const image = card.querySelector('img');
                const thumbnailSrc = image?.complete && image.naturalWidth > 0 ? image.currentSrc : undefined;
                onPhotoClick(Number(card.dataset.photoIndex), thumbnailSrc);
            }}
            onPointerEnter={(event) => {
                if (event.pointerType === 'mouse') onPreviewIntent();
            }}
            onFocusCapture={onPreviewIntent}
        >
            {columns.map((cards, index) => (
                <div key={index}>{cards}</div>
            ))}
        </div>
    );
}

export default memo(PhotoGrid);
