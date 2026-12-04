import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";

export default function Loading() {
    return (
        <div className="blog-content-gutter w-full space-y-4 px-6 py-8 sm:px-8">
            <SkeletonStatus>正在加载页面</SkeletonStatus>
            <Skeleton className="h-7 w-36" />
            <Skeleton className="h-4 w-56 max-w-full" />
        </div>
    );
}
