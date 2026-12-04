import MediaCardSkeleton from "@/components/MediaCardSkeleton";
import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";

export default function CatalogLoading() {
  return (
    <main className="flex h-screen min-w-0 flex-1 bg-white">
      <SkeletonStatus>正在加载资源目录</SkeletonStatus>
      <aside className="blog-section-sidebar w-full shrink-0 space-y-5 p-4 lg:w-64 lg:border-r lg:border-gray-200">
        <div className="space-y-2">
          <Skeleton className="h-6 w-32 lg:h-5" />
          <Skeleton className="h-4 w-5/6" />
        </div>
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="flex min-h-9 items-center justify-between gap-3 px-2">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-3 w-8" />
          </div>
        ))}
      </aside>
      <section className="blog-content-gutter hidden min-w-0 flex-1 overflow-y-auto p-8 lg:block">
        <div className="mb-6 flex items-center justify-between gap-4">
          <Skeleton className="h-6 w-28" />
          <Skeleton className="h-9 w-64 rounded-lg" />
        </div>
        <div className="blog-card-grid grid gap-4 xl:grid-cols-2 xl:gap-6">
          {[0, 1, 2].map((index) => <MediaCardSkeleton key={index} />)}
        </div>
      </section>
    </main>
  );
}
