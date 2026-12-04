import MediaCardSkeleton from "@/components/MediaCardSkeleton";
import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";

export function BookmarksSkeleton({ isMobile = false }: { isMobile?: boolean }) {
  const categoryRows = (
    <div className="space-y-2">
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="flex min-h-11 items-center gap-3 rounded-lg border border-zinc-100 px-3">
          <Skeleton className={index % 2 ? "h-4 w-28 max-w-[60%]" : "h-4 w-20"} />
          <Skeleton className="ml-auto h-3 w-8" />
        </div>
      ))}
    </div>
  );

  if (isMobile) {
    return (
      <div className="p-4">
        <SkeletonStatus>正在加载书签分类</SkeletonStatus>
        <Skeleton className="mb-6 h-7 w-24" />
        {categoryRows}
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh">
      <SkeletonStatus>正在加载书签</SkeletonStatus>
      <aside className="blog-section-sidebar w-64 shrink-0 border-r bg-white p-4">
        <Skeleton className="mb-5 h-5 w-24" />
        {categoryRows}
      </aside>
      <main className="blog-content-gutter min-w-0 flex-1 p-8">
        <div className="mb-6 flex items-center justify-between gap-3">
          <Skeleton className="h-7 w-36" />
          <Skeleton className="size-11 shrink-0 rounded-lg" />
        </div>
        <div className="blog-card-grid grid w-full grid-cols-2 gap-6">
          {Array.from({ length: 4 }, (_, index) => <MediaCardSkeleton key={index} />)}
        </div>
      </main>
    </div>
  );
}
