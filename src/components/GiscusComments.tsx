'use client';

import dynamic from 'next/dynamic';
import { memo } from 'react';
import { useNearViewport } from '@/hooks/useNearViewport';

const Giscus = dynamic(() => import('@giscus/react').then((module) => module.default), { ssr: false });

interface GiscusCommentsProps {
    className?: string;
    isOpenGiscus?: boolean;
    giscusRepo?: string;
    giscusRepoId?: string;
    giscusCategory?: string;
    giscusCategoryId?: string;
}

function GiscusComments({
    className,
    isOpenGiscus,
    giscusRepo,
    giscusRepoId,
    giscusCategory,
    giscusCategoryId,
}: GiscusCommentsProps) {
    const { ref, nearViewport } = useNearViewport<HTMLDivElement>(
        Boolean(isOpenGiscus && giscusRepo && giscusRepoId && giscusCategoryId),
    );

    // 如果未开启或缺少必要配置，不渲染评论组件
    if (!isOpenGiscus || !giscusRepo || !giscusRepoId || !giscusCategoryId) {
        return null;
    }

    return (
        <div id="comments" ref={ref} className={`mt-8 pt-8 border-t border-gray-200 dark:border-gray-700 ${className || ''}`}>
            {nearViewport && (
                <Giscus
                    repo={giscusRepo as `${string}/${string}`}
                    repoId={giscusRepoId}
                    category={giscusCategory}
                    categoryId={giscusCategoryId}
                    mapping="pathname"
                    strict="0"
                    reactionsEnabled="1"
                    emitMetadata="0"
                    inputPosition="bottom"
                    theme="preferred_color_scheme"
                    lang="zh-CN"
                    loading="lazy"
                />
            )}
        </div>
    );
}

export default memo(GiscusComments);
