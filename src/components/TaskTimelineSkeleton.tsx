import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";

export default function TaskTimelineSkeleton({ label }: { label: string }) {
  return (
    <div className="space-y-4">
      <SkeletonStatus>{label}</SkeletonStatus>
      <div className="border-b border-zinc-200 pb-3">
        <Skeleton className="h-5 w-20" />
      </div>
      <Skeleton className="ml-4 h-4 w-16" />
      <div className="ml-4 space-y-4">
        {[0, 1, 2].map((index) => (
          <div key={index} className="flex gap-3 sm:gap-6">
            <div className="flex flex-col items-center gap-1">
              <Skeleton className="size-3 rounded-full" />
              <div aria-hidden="true" className="w-px flex-1 bg-zinc-200" />
            </div>
            <div className="min-w-0 flex-1 space-y-3 rounded-xl border border-zinc-200 bg-white p-4">
              <div className="flex items-center gap-3">
                <Skeleton className="size-4 shrink-0" />
                <Skeleton className="h-4 w-2/5" />
                <Skeleton className="ml-auto h-5 w-12" />
              </div>
              <Skeleton className="ml-7 h-3 w-3/5" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
