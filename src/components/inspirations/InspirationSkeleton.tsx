import PageHeader from "@/components/PageHeader";
import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";

export default function InspirationSkeleton({ itemCount = 3 }: { itemCount?: number }) {
  return (
    <main className="h-screen min-w-0 flex-1 overflow-y-auto px-4 py-4 sm:py-16">
      <div className="mx-auto w-full max-w-3xl">
        <PageHeader title="灵感笔记" description="记录生活中的灵感和想法" />
        <SkeletonStatus>正在加载灵感笔记</SkeletonStatus>
        <div className="space-y-6">
          {Array.from({ length: itemCount }, (_, index) => (
            <div key={index} className="space-y-3 rounded-xl border border-zinc-100 bg-white p-4 sm:p-5">
              <div className="flex items-center gap-3">
                <Skeleton className="size-9 shrink-0 rounded-full" />
                <div className="space-y-2">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-3 w-16" />
                </div>
              </div>
              <Skeleton className="h-4 w-full max-w-lg" />
              <Skeleton className={index % 2 ? "h-4 w-4/5" : "h-4 w-2/3"} />
              <div className="flex gap-2 pt-1">
                <Skeleton className="h-5 w-16 rounded-full" />
                <Skeleton className="h-5 w-12 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
