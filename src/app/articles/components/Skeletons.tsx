import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";

export function ArticleBrowserSkeleton({ showArticlesOnMobile = false }: { showArticlesOnMobile?: boolean }) {
  return (
    <div className="w-full">
      <div className="md:hidden">
        {showArticlesOnMobile ? (
          <div className="p-4">
            <Skeleton className="mb-4 h-5 w-28" />
            <ArticleSkeleton />
          </div>
        ) : <CategorySkeleton />}
      </div>
      <div className="hidden w-full md:flex">
        <div className="blog-article-index min-h-screen shrink-0 border-r bg-white">
          <CategorySkeleton />
        </div>
        <div className="blog-content-gutter min-w-0 flex-1 bg-white px-8 py-4">
          <Skeleton className="mb-6 h-7 w-1/4" />
          <ArticleSkeletonDesktop />
        </div>
      </div>
    </div>
  );
}

export function ArticleSkeleton() {
  return (
    <div className="divide-y divide-zinc-100">
      <SkeletonStatus>正在加载文章列表</SkeletonStatus>
      {Array.from({ length: 5 }, (_, index) => (
        <div key={index} className="space-y-2.5 py-4">
          <Skeleton className={index % 2 ? "h-5 w-5/6" : "h-5 w-3/4"} />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-4/5" />
          <div className="flex items-center gap-2 pt-1">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="ml-auto h-3 w-8" />
            <Skeleton className="h-3 w-8" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ArticleSkeletonDesktop() {
  return (
    <div className="space-y-2">
      <SkeletonStatus>正在加载文章列表</SkeletonStatus>
      {Array.from({ length: 7 }, (_, index) => (
        <div key={index} className="space-y-2.5 rounded-lg border border-zinc-100 bg-zinc-50/60 p-3">
          <Skeleton className={index % 2 ? "h-4 w-4/5" : "h-4 w-3/5"} />
          <div className="flex items-center gap-3">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="ml-auto h-3 w-7" />
            <Skeleton className="h-3 w-7" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function CategorySkeleton() {
  return (
    <div className="h-full">
      <SkeletonStatus>正在加载文章分类</SkeletonStatus>
      <div className="flex items-center justify-between border-b border-zinc-100 p-4">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="size-7 rounded-lg" />
      </div>
      <div className="space-y-1 p-4">
        {Array.from({ length: 7 }, (_, index) => (
          <div key={index} className="flex min-h-11 items-center gap-2 px-2">
            <Skeleton className="size-4 shrink-0" />
            <Skeleton className={index % 2 ? "h-4 w-1/2" : "h-4 w-2/3"} />
            <Skeleton className="ml-auto h-3 w-6 shrink-0" />
          </div>
        ))}
      </div>
    </div>
  );
}
