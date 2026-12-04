import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";

export function WorkspaceTableSkeleton() {
  return (
    <div className="divide-y divide-zinc-100">
      <SkeletonStatus>正在加载工作空间清单</SkeletonStatus>
      <div className="grid grid-cols-[1fr_1fr_auto] items-center gap-5 rounded-t-xl bg-zinc-50 px-4 py-3">
        <Skeleton className="h-4 w-12" />
        <Skeleton className="h-4 w-10" />
        <div aria-hidden="true" className="w-14" />
      </div>
      {Array.from({ length: 5 }, (_, index) => (
        <div key={index} className="grid grid-cols-[1fr_1fr_auto] items-center gap-5 px-4 py-3.5">
          <Skeleton className={index % 2 ? "h-4 w-4/5" : "h-4 w-2/3"} />
          <Skeleton className="h-3 w-3/5" />
          <Skeleton className="h-4 w-14" />
        </div>
      ))}
    </div>
  );
}
