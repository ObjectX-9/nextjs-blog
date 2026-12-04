import { Skeleton } from "@/components/ui/skeleton";
import LoadingSkeleton from "./components/LoadingSkeleton";

export default function AlbumLoading() {
  return (
    <main className="h-dvh w-full overflow-y-auto bg-stone-50 px-3 pb-16 pt-4 text-stone-900 sm:px-6 sm:pt-5 lg:px-9">
      <div className="mx-auto max-w-[1920px]">
        <header className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 border-b border-stone-200 pb-3 sm:mb-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,16rem)_auto]">
          <div className="col-span-2 flex flex-wrap items-center gap-x-3 gap-y-1 sm:col-span-1">
            <h1 className="text-xl font-semibold tracking-[-0.03em] sm:text-2xl">生活相册</h1>
            <Skeleton className="h-3 w-20 bg-stone-200/75" />
          </div>
          <Skeleton className="h-11 w-full rounded-lg bg-stone-200/75 sm:h-9" />
          <Skeleton className="size-9 rounded-lg bg-stone-200/75" />
        </header>
        <LoadingSkeleton />
      </div>
    </main>
  );
}
