"use client";

import type { ComponentPropsWithoutRef } from "react";
import { useNearViewport } from "@/hooks/useNearViewport";

export default function DeferredVideo(props: ComponentPropsWithoutRef<"video">) {
    const { ref, nearViewport } = useNearViewport<HTMLDivElement>();

    return (
        <div ref={ref} className="absolute inset-0">
            {nearViewport && <video {...props} preload="none" playsInline />}
        </div>
    );
}
