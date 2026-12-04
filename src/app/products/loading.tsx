import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";
import styles from "./products.module.css";

export default function ProductsLoading() {
  return (
    <main className={`${styles.page} min-w-0 flex-1 overflow-y-auto`}>
      <SkeletonStatus>正在加载产品</SkeletonStatus>
      <div className={styles.pageContent}>
        <header className={styles.masthead}><h1>我的产品</h1></header>
        <div className={`${styles.productCard} ${styles.featuredCard} blog-glass-card`}>
          <div className={styles.preview}>
            <div className={`${styles.devices} flex items-center justify-center gap-3 px-6 sm:gap-6`}>
              <Skeleton className="hidden aspect-[9/18] w-[15%] max-w-36 rounded-2xl opacity-60 sm:block" />
              <Skeleton className="aspect-[9/18] h-[67%] rounded-2xl opacity-80" />
              <Skeleton className="aspect-[9/18] h-[82%] rounded-[1.4rem] bg-zinc-300/70" />
              <Skeleton className="aspect-[9/18] h-[67%] rounded-2xl opacity-80" />
              <Skeleton className="hidden aspect-[9/18] w-[15%] max-w-36 rounded-2xl opacity-60 sm:block" />
            </div>
          </div>
          <div className={styles.featuredDetails}>
            <div className="min-w-0 flex-1 space-y-3">
              <Skeleton className="h-8 w-40" />
              <Skeleton className="h-4 w-4/5 max-w-lg" />
            </div>
            <Skeleton className="h-11 w-24 rounded-full" />
          </div>
        </div>
      </div>
    </main>
  );
}
