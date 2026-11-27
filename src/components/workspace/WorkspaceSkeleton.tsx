import { Skeleton } from "@/components/ui/skeleton";

export function WorkspaceTableSkeleton() {
  return (
    <div className="space-y-4 p-4" aria-hidden="true">
      <div className="flex border-b pb-2">
        <Skeleton className="h-8 w-1/3 mr-4" />
        <Skeleton className="h-8 w-1/3 mr-4" />
        <Skeleton className="h-8 w-1/3" />
      </div>
      {Array.from({ length: 5 }, (_, index) => (
        <div key={index} className="flex py-3">
          <Skeleton className="h-6 w-1/3 mr-4" />
          <Skeleton className="h-6 w-1/3 mr-4" />
          <Skeleton className="h-6 w-1/3" />
        </div>
      ))}
    </div>
  );
}
