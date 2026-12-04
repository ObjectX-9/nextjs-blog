import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";

export default function HomeLoading() {
  return (
    <main className="flex h-screen w-full flex-col overflow-y-auto px-8 py-8">
      <SkeletonStatus>正在加载首页</SkeletonStatus>
      <div className="relative w-full">
        <Skeleton className="mx-auto h-[25vh] w-4/5 rounded-xl" />
        <div className="absolute -bottom-16 left-1/2 size-32 -translate-x-1/2 rounded-full bg-white p-2 shadow-lg">
          <Skeleton className="size-full rounded-full" />
        </div>
      </div>
      <div className="blog-home-column mx-auto mt-24 w-full max-w-3xl">
        <Skeleton className="mt-4 h-4 w-5/6 max-w-lg" />
        <div className="blog-home-details mt-8 max-w-2xl space-y-8">
          <div className="space-y-3">
            <Skeleton className="h-5 w-20" />
            <div className="flex flex-wrap gap-2">
              {[0, 1, 2, 3].map((index) => <Skeleton key={index} className="h-9 w-20 rounded-lg" />)}
            </div>
          </div>
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="space-y-3">
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-3 w-full max-w-md" />
              <Skeleton className="h-3 w-2/3 max-w-xs" />
            </div>
          ))}
        </div>
        <HomeArticleRowsSkeleton />
      </div>
    </main>
  );
}

export function HomeArticleRowsSkeleton() {
  return (
    <div className="divide-y divide-zinc-100">
      {[0, 1, 2].map((index) => (
        <div key={index} className="grid grid-cols-[3rem_minmax(0,1fr)] items-center gap-4 py-4">
          <Skeleton className="h-3 w-9" />
          <div className="flex items-center gap-4">
            <Skeleton className="h-3 w-10 shrink-0" />
            <Skeleton className="h-4 w-full max-w-xs" />
            <Skeleton className="ml-auto hidden h-3 w-14 shrink-0 sm:block" />
          </div>
        </div>
      ))}
    </div>
  );
}
