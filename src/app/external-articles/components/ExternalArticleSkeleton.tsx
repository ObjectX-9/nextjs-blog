import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";

export default function ExternalArticleSkeleton({ mobile = false }: { mobile?: boolean }) {
  return (
    <div className={mobile ? "space-y-3" : "space-y-1"}>
      <SkeletonStatus>正在加载收录文章</SkeletonStatus>
      {Array.from({ length: 5 }, (_, index) => (
        <div key={index} className={mobile
          ? "space-y-3 rounded-lg border border-zinc-200 p-3"
          : "flex min-h-10 items-center justify-between gap-4 rounded-md px-2"}>
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <Skeleton className="size-3.5 shrink-0" />
            <Skeleton className={index % 2 ? "h-4 w-3/5" : "h-4 w-4/5"} />
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <Skeleton className="h-5 w-12" />
            <Skeleton className="h-3 w-20" />
          </div>
        </div>
      ))}
    </div>
  );
}
