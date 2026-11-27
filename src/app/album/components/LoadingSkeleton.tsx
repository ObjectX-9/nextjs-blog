export default function LoadingSkeleton() {
    return (
        <div
            role="status"
            className="grid grid-cols-2 items-start gap-2 min-[768px]:grid-cols-3 min-[1200px]:grid-cols-4 min-[1600px]:grid-cols-5 md:gap-3"
        >
            <span className="sr-only">正在加载照片</span>
            {Array.from({ length: 10 }, (_, index) => (
                <div
                    key={index}
                    aria-hidden="true"
                    className="rounded-xl bg-stone-200/70 motion-safe:animate-pulse"
                    style={{ aspectRatio: index % 3 === 1 ? '1 / 1' : '4 / 3' }}
                />
            ))}
        </div>
    );
}
