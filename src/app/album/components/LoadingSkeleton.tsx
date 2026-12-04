import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";

const columns = [
    { visibility: "grid", shapes: ["aspect-[4/3]", "aspect-square", "aspect-[3/2]"] },
    { visibility: "grid", shapes: ["aspect-square", "aspect-[3/2]", "aspect-[4/3]"] },
    { visibility: "hidden min-[768px]:grid", shapes: ["aspect-[3/2]", "aspect-square", "aspect-[4/3]"] },
    { visibility: "hidden min-[1200px]:grid", shapes: ["aspect-[4/3]", "aspect-[3/2]", "aspect-square"] },
    { visibility: "hidden min-[1600px]:grid", shapes: ["aspect-square", "aspect-[4/3]", "aspect-[3/2]"] },
    { visibility: "hidden min-[2048px]:grid", shapes: ["aspect-[3/2]", "aspect-[4/3]", "aspect-square"] },
];

export default function LoadingSkeleton() {
    return (
        <div className="grid grid-cols-2 items-start gap-2 min-[768px]:grid-cols-3 min-[1200px]:grid-cols-4 min-[1600px]:grid-cols-5 min-[2048px]:grid-cols-6 md:gap-3">
            <SkeletonStatus>正在加载照片</SkeletonStatus>
            {columns.map(({ visibility, shapes }, index) => (
                <div key={index} className={`${visibility} gap-2 md:gap-3`}>
                    {shapes.map((shape) => <Skeleton key={shape} className={`${shape} rounded-xl bg-stone-200/75`} />)}
                </div>
            ))}
        </div>
    );
}
