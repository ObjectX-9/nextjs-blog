import LoadingSkeleton from "./components/LoadingSkeleton";

export default function AlbumLoading() {
  return (
    <main className="h-dvh w-full overflow-y-auto bg-stone-50 px-3 pb-16 pt-8 text-stone-900 sm:px-6 md:pt-12 lg:px-9">
      <div className="mx-auto max-w-[1680px]">
        <header className="mb-4 border-b border-stone-200 pb-4 sm:mb-6 sm:pb-5">
          <h1 className="text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">生活相册</h1>
          <div aria-hidden="true" className="mt-4 h-11 w-full rounded-lg bg-stone-200/70 motion-safe:animate-pulse sm:ml-auto sm:mt-5 sm:w-72" />
        </header>
        <LoadingSkeleton />
      </div>
    </main>
  );
}
