import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";

export function TodoSkeleton() {
  return (
    <div className="space-y-3 rounded-xl border border-zinc-200 bg-white p-5">
      <div className="flex items-center gap-3">
        <Skeleton className="size-4 shrink-0" />
        <Skeleton className="h-4 w-36 max-w-[56%]" />
        <Skeleton className="ml-auto h-6 w-14 shrink-0 rounded-lg" />
      </div>
      <Skeleton className="ml-7 h-3 w-3/5" />
      <div className="flex items-center gap-2">
        <Skeleton className="h-6 w-12 rounded-lg" />
        <Skeleton className="h-6 w-20 rounded-lg" />
        <Skeleton className="ml-auto h-5 w-10" />
      </div>
    </div>
  );
}

export function TodoListSkeleton() {
  return (
    <div className="space-y-3">
      <SkeletonStatus>正在加载待办事项</SkeletonStatus>
      <Skeleton className="mb-3 h-4 w-28" />
      {[0, 1, 2].map((index) => <TodoSkeleton key={index} />)}
    </div>
  );
}
