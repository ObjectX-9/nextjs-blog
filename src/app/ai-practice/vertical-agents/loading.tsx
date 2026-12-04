import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";
import styles from "./vertical-agents.module.css";

export default function VerticalAgentsLoading() {
  return (
    <main className="h-dvh min-w-0 flex-1 overflow-y-auto bg-white">
      <SkeletonStatus>正在加载垂类 Agent</SkeletonStatus>
      <div className={`${styles.pageContent} blog-content-gutter`}>
        <h1 className="mb-6 text-2xl font-bold">垂类 Agent 开发</h1>
        <div className="blog-glass-card overflow-hidden rounded-2xl border border-gray-200">
          <div className={`${styles.cardHeader} flex flex-wrap items-end justify-between gap-4`}>
            <div className="min-w-0 flex-1 space-y-3">
              <Skeleton className="h-8 w-40" />
              <Skeleton className="h-4 w-4/5 max-w-xs" />
            </div>
            <Skeleton className="h-11 w-24 rounded-full" />
          </div>
          <div className={styles.showcase}>
            <div className="space-y-3">
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-3/4" />
            </div>
            <div className={styles.preview}>
              <Skeleton className={`${styles.device} rounded-[1.25rem]`} />
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
