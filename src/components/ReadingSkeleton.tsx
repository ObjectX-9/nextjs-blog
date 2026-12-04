import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";

export function ReadingBodySkeleton() {
  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-[94%]" />
        <Skeleton className="h-4 w-3/5" />
      </div>
      <div className="space-y-3">
        <Skeleton className="h-6 w-2/5" />
        <Skeleton className="h-4 w-[95%]" />
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-4 w-[64%]" />
      </div>
    </div>
  );
}

export default function ReadingSkeleton({ timeline = false }: { timeline?: boolean }) {
  return (
    <div className="h-dvh min-w-0 flex-1 overflow-y-auto">
      <SkeletonStatus>{timeline ? "正在加载时间笔记" : "正在加载文章正文"}</SkeletonStatus>
      <div className={`flex items-center border-b border-zinc-200 px-4 py-3 ${timeline ? "sm:hidden" : "md:hidden"}`}>
        <Skeleton className="size-11 shrink-0 rounded-lg" />
        <Skeleton className="mx-auto h-5 w-2/5" />
        <Skeleton className="size-11 shrink-0 rounded-lg" />
      </div>
      <div className={`${timeline ? "" : "blog-reading-column"} mx-auto max-w-4xl px-4 pb-16 pt-6 md:px-8 md:pt-8`}>
        <div className="mb-7 flex items-start justify-between gap-4">
          <Skeleton className="h-8 w-3/4 md:h-10" />
          {!timeline && <Skeleton className="hidden size-11 shrink-0 rounded-lg md:block" />}
        </div>
        {timeline && <Skeleton className="mb-6 h-4 w-36" />}
        <ReadingBodySkeleton />
      </div>
    </div>
  );
}
