import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function ProjectRequirementSkeleton() {
  return (
    <Card className="space-y-3 rounded-xl border-zinc-200 p-5">
      <div className="flex items-center gap-3">
        <Skeleton className="size-4 shrink-0" />
        <Skeleton className="h-4 w-40 max-w-[60%]" />
        <Skeleton className="ml-auto h-6 w-16 rounded-lg" />
      </div>
      <div className="ml-7 space-y-3">
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-5 w-12" />
          <Skeleton className="h-5 w-14" />
          <Skeleton className="h-5 w-20" />
        </div>
        <Skeleton className="h-3 w-4/5" />
      </div>
    </Card>
  );
}
