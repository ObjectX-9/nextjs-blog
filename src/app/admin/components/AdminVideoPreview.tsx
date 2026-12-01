'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { Play } from 'lucide-react';
import AdminPreviewImage from './AdminPreviewImage';

const DouyinVideoPreview = dynamic(
  () => import('@/components/DouyinVideoPreview').then(module => module.DouyinVideoPreview),
  { loading: () => <p role="status" className="grid h-full place-items-center text-sm text-muted-foreground">正在加载视频…</p> },
);

type PreviewSource = { title?: string; poster?: string } & (
  | { type: 'file' | 'douyin'; url: string }
  | { type: 'bilibili'; bvid: string; page?: number }
);

export default function AdminVideoPreview(source: PreviewSource) {
  const [opened, setOpened] = useState<string>();
  const player = useRef<HTMLDivElement>(null);
  const sourceKey = source.type === 'bilibili' ? `bilibili:${source.bvid}:${source.page ?? 1}` : `${source.type}:${source.url}`;
  const active = opened === sourceKey;
  const platform = source.type === 'bilibili' ? '哔哩哔哩视频' : source.type === 'douyin' ? '抖音视频' : '视频';
  const label = source.title || platform;

  useEffect(() => {
    if (active) player.current?.focus({ preventScroll: true });
  }, [active]);

  if (active) {
    return (
      <div ref={player} tabIndex={-1} role="group" aria-label={label} className="absolute inset-0">
        {source.type === 'bilibili' ? (
          <iframe
            src={`https://player.bilibili.com/player.html?${new URLSearchParams({
              bvid: source.bvid, page: String(source.page ?? 1), autoplay: '1',
            })}`}
            title={label}
            allow="autoplay; fullscreen"
            allowFullScreen
            className="h-full w-full border-0"
          />
        ) : source.type === 'douyin' ? (
          <DouyinVideoPreview url={source.url} autoPlay />
        ) : (
          <video src={source.url} poster={source.poster} controls playsInline autoPlay preload="none"
            aria-label={label} className="h-full w-full bg-black object-contain" />
        )}
      </div>
    );
  }

  return (
    <button type="button" className="absolute inset-0 grid h-full w-full place-items-center rounded-lg bg-muted text-foreground"
      aria-label={`播放${label}`} onClick={() => setOpened(sourceKey)}>
      {source.poster && <AdminPreviewImage src={source.poster} alt="" sizes="(max-width: 768px) 100vw, 50vw" className="rounded-lg object-cover" />}
      <span className="relative inline-flex items-center gap-2 rounded-full bg-zinc-900 px-3 py-2 text-xs font-medium text-white">
        <Play size={14} aria-hidden="true" /> 播放{platform}
      </span>
    </button>
  );
}
