import { useEffect, useRef, useState } from "react";
import { observeNearViewport } from "@/lib/observe-near-viewport";

export function useNearViewport<T extends Element>(enabled = true, rootSelector?: string) {
    const ref = useRef<T>(null);
    const [nearViewport, setNearViewport] = useState(false);

    useEffect(() => {
        if (!enabled || !ref.current || nearViewport) return;
        const root = rootSelector ? ref.current.closest(rootSelector) : null;
        return observeNearViewport(ref.current, () => setNearViewport(true), root);
    }, [enabled, nearViewport, rootSelector]);

    return { ref, nearViewport };
}
