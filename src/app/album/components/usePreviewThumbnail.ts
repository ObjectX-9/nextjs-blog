import { useCallback, useRef, useState, type RefObject } from 'react';
import type { IPhoto } from '@/app/model/photo';

function loadedThumbnail(root: HTMLDivElement | null, index: number) {
    const image = root?.querySelector<HTMLImageElement>(`[data-photo-index="${index}"] img`);
    return image?.complete && image.naturalWidth > 0 ? image.currentSrc : undefined;
}

export function usePreviewThumbnail(
    photos: IPhoto[],
    currentIndex: number,
    onIndexChange: (index: number) => void,
    onNextPage: () => void,
    photoGridRef: RefObject<HTMLDivElement>,
    thumbnailSrc?: string,
) {
    const thumbnailsRef = useRef<HTMLDivElement>(null);
    const [thumbnail, setThumbnail] = useState<{ index: number; photoSrc: string; src: string } | null>(null);

    const selectPhoto = useCallback((index: number) => {
        if (index === photos.length && index === currentIndex + 1) {
            onNextPage();
            return;
        }

        const photo = photos[index];
        if (!photo || index === currentIndex) return;

        const src = loadedThumbnail(photoGridRef.current, index) || loadedThumbnail(thumbnailsRef.current, index);
        setThumbnail(src ? { index, photoSrc: photo.src, src } : null);
        onIndexChange(index);
    }, [currentIndex, onIndexChange, onNextPage, photoGridRef, photos]);

    const fallbackSrc = thumbnailSrc ?? (thumbnail?.index === currentIndex && thumbnail.photoSrc === photos[currentIndex]?.src
        ? thumbnail.src : undefined);

    return { thumbnailsRef, fallbackSrc, selectPhoto };
}
