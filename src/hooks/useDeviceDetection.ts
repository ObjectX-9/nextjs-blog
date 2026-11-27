import { useCallback, useMemo, useSyncExternalStore } from 'react';

const getServerSnapshot = () => false;

export const useDeviceDetection = (breakpoint: number = 640) => {
    const media = useMemo(() => typeof window === 'undefined' ? null
        : window.matchMedia(`(max-width: ${breakpoint - 0.02}px)`), [breakpoint]);

    const subscribe = useCallback((onChange: () => void) => {
        media?.addEventListener('change', onChange);
        return () => media?.removeEventListener('change', onChange);
    }, [media]);
    const getSnapshot = useCallback(() => media?.matches ?? false, [media]);

    return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}; 
