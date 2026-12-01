'use client';

import { useState } from 'react';
import Image, { type ImageLoader } from 'next/image';
import { useNearViewport } from '@/hooks/useNearViewport';

const unsignedBlogImage = /^https:\/\/next-blog\.oss-cn-beijing\.aliyuncs\.com\/[^?#]+$/i;
const resizeBlogImage: ImageLoader = ({ src, width }) => `${src}?x-oss-process=image/resize,w_${width}`;

export default function AdminPreviewImage({ src, alt, sizes, className }: {
  src: string;
  alt: string;
  sizes: string;
  className?: string;
}) {
  const { ref, nearViewport } = useNearViewport<HTMLSpanElement>(true, 'main');
  const [failedSource, setFailedSource] = useState<string>();
  const useOssResize = unsignedBlogImage.test(src);
  const unoptimized = failedSource === src || (!useOssResize && !src.startsWith('/api/work-skills/'));

  return (
    <span ref={ref} className="absolute inset-0" onErrorCapture={unoptimized ? undefined : () => setFailedSource(src)}>
      {nearViewport && (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          loader={useOssResize && !unoptimized ? resizeBlogImage : undefined}
          unoptimized={unoptimized}
          loading="eager"
          className={className}
        />
      )}
    </span>
  );
}
