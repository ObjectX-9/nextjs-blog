'use client';

import type { ReactNode } from 'react';
import { useNearViewport } from '@/hooks/useNearViewport';

export function DeferredChart({ height, children }: { height: number; children: ReactNode }) {
  const { ref, nearViewport } = useNearViewport<HTMLDivElement>();

  return (
    <div ref={ref} className="min-w-0" style={{ minHeight: height }}>
      {nearViewport && children}
    </div>
  );
}
