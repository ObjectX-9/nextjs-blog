import { Skeleton } from "@/components/ui/skeleton";

export default function MediaCardSkeleton() {
  return (
    <div className="min-w-0 overflow-hidden rounded-lg border border-zinc-200 bg-white">
      <div className="aspect-video bg-zinc-50 p-3">
        <Skeleton className="size-full rounded-md" />
      </div>
      <div className="space-y-2.5 p-4">
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-2/5" />
      </div>
    </div>
  );
}
