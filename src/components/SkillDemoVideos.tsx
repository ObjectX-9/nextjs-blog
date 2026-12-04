"use client";

import { ArrowUpRight, Play } from "lucide-react";
import { useState } from "react";
import type { parseSkillDemoVideo } from "@/lib/skill-product-media";

type DemoVideo = NonNullable<ReturnType<typeof parseSkillDemoVideo>>;

export default function SkillDemoVideos({ title, videos, poster }: {
  title: string;
  videos: DemoVideo[];
  poster?: string;
}) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const video = videos[selectedIndex] ?? videos[0];
  if (!video) return null;

  const label = videos.length > 1 ? `${title} · 示例视频 ${selectedIndex + 1}` : `${title}示例视频`;

  return (
    <section aria-labelledby="skill-demo" className="space-y-4 rounded-3xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <h2 id="skill-demo" className="text-lg font-semibold tracking-tight text-zinc-950">示例视频</h2>
        {video.kind === "bilibili" && (
          <a href={video.url} target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-sm text-sm text-zinc-600 hover:text-zinc-950 hover:underline">
            在 B 站观看 <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        )}
      </div>
      {videos.length > 1 && (
        <div role="group" aria-label="切换示例视频" className="flex flex-wrap gap-2">
          {videos.map(({ url }, index) => (
            <button key={url} type="button" aria-pressed={index === selectedIndex}
              onClick={() => setSelectedIndex(index)}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${
                index === selectedIndex
                  ? "border-zinc-950 bg-zinc-950 text-white"
                  : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100"
              }`}>
              <Play size={13} aria-hidden="true" /> 视频 {index + 1}
            </button>
          ))}
        </div>
      )}
      <div key={video.url} className="aspect-video overflow-hidden rounded-xl bg-zinc-950">
        {video.kind === "bilibili" ? (
          <iframe src={video.embedUrl} title={label} loading="lazy" allowFullScreen
            sandbox="allow-scripts allow-same-origin allow-popups allow-forms" referrerPolicy="no-referrer"
            className="h-full w-full border-0" />
        ) : (
          <video src={video.url} poster={poster} controls playsInline preload="none"
            aria-label={label} className="h-full w-full object-contain" />
        )}
      </div>
    </section>
  );
}
