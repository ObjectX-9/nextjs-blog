import { ReadingBodySkeleton } from "@/components/ReadingSkeleton";
import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";

export default function ResourceDetailsLoading() {
  return (
    <main className="h-screen min-w-0 flex-1 overflow-y-auto bg-white">
      <article className="blog-reading-column mx-auto max-w-4xl px-4 pb-24 pt-8 sm:px-6 sm:pt-16">
        <SkeletonStatus>正在加载详情</SkeletonStatus>
        <Skeleton className="mb-6 h-4 w-32" />
        <header className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b border-gray-200 pb-6">
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-8 w-3/4" />
            <Skeleton className="h-4 w-full" />
          </div>
          <Skeleton className="h-8 w-24 rounded-lg" />
        </header>
        <ReadingBodySkeleton />
      </article>
    </main>
  );
}
