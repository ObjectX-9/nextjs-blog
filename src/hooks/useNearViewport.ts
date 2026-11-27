import { useEffect, useRef, useState } from "react";
import { observeNearViewport } from "@/lib/observe-near-viewport";

export function useNearViewport<T extends Element>(enabled = true) {
    const ref = useRef<T>(null);
    const [nearViewport, setNearViewport] = useState(false);

    useEffect(() => {
        if (!enabled || !ref.current || nearViewport) return;
        return observeNearViewport(ref.current, () => setNearViewport(true));
    }, [enabled, nearViewport]);

    return { ref, nearViewport };
}
