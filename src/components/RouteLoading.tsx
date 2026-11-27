export default function Loading() {
    return (
        <div className="w-full space-y-4 px-6 py-8 sm:px-8" role="status">
            <span className="sr-only">正在加载页面</span>
            <div aria-hidden="true" className="h-7 w-36 rounded bg-zinc-200 motion-safe:animate-pulse" />
            <div aria-hidden="true" className="h-4 w-56 max-w-full rounded bg-zinc-100 motion-safe:animate-pulse" />
        </div>
    );
}
