import PageHeader from "@/components/PageHeader";
import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";

export default function RecordListSkeleton({ title, description, travel = false }: {
  title: string;
  description: string;
  travel?: boolean;
}) {
  return (
    <main className="h-screen min-w-0 flex-1 overflow-y-auto px-4 py-8 sm:py-16">
      <div className="mx-auto w-full max-w-4xl">
        <PageHeader title={title} description={description} />
        <SkeletonStatus>正在加载记录</SkeletonStatus>
        <Skeleton className="mb-6 h-6 w-28 sm:mb-8" />
        <div className="space-y-6">
          {[0, 1, 2].map((index) => (
            <div key={index} className="relative">
              <div aria-hidden="true" className="absolute inset-y-0 left-6 w-px bg-zinc-200" />
              <Skeleton className="absolute left-3 top-6 size-6 rounded-full" />
              <div className="ml-16 space-y-3 rounded-lg border border-zinc-100 bg-white p-4">
                <div className="flex items-center gap-2.5">
                  <Skeleton className="h-5 w-40 max-w-[65%]" />
                  {travel && <Skeleton className="h-5 w-14 rounded-full" />}
                </div>
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/5" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
