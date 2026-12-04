import { materialCategories } from "@/app/ai-practice/generation";
import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";
import styles from "./materials-gallery.module.css";

export default function MaterialsLoading({ categoryId }: { categoryId?: string }) {
  const category = materialCategories.find(({ id }) => id === categoryId);
  const previewShape = categoryId === "mobile-app" ? "h-full w-2/3 rounded-2xl" :
    categoryId === "motion" ? "h-9 w-24 rounded-lg" : "aspect-video w-4/5 rounded-xl";

  return (
    <main className="flex min-h-dvh min-w-0 flex-1 flex-col bg-white sm:h-dvh sm:flex-row">
      <SkeletonStatus>正在加载物料</SkeletonStatus>
      <aside className="blog-section-sidebar custom-scrollbar-thin max-h-[48dvh] flex-none overflow-y-auto border-b border-gray-200 p-4 sm:max-h-none sm:w-64 sm:border-b-0 sm:border-r sm:p-8">
        <p className="mb-2 text-2xl font-bold">{category?.name ?? "AI 物料"}</p>
        <Skeleton className="mb-2 h-3 w-full" />
        <Skeleton className="h-3 w-3/4" />
        <div className="mt-6 space-y-1">
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="flex h-11 items-center justify-between gap-2 px-3">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-3 w-4" />
            </div>
          ))}
        </div>
      </aside>
      <section className="min-w-0 flex-1 sm:overflow-y-auto">
        <div className={`${styles.frame} ${styles.content}`}>
          <div className={styles.heading}>
            <h1>{category?.name ?? "全部物料"}</h1>
            <div className={styles.headingTools}>
              <Skeleton className="h-11 w-[17rem] max-w-full rounded-lg" />
              <Skeleton className="h-7 w-16 shrink-0 rounded-full" />
            </div>
          </div>
          <div className={styles.grid} data-layout={categoryId ?? "all"}>
            {[0, 1, 2, 3].map((index) => (
              <div key={index} className={styles.card} data-format={categoryId}>
                <div className={styles.artwork}>
                  <div className={styles.posterFrame}><Skeleton className={previewShape} /></div>
                </div>
                <div className={styles.caption}>
                  <Skeleton className="h-4 w-28 max-w-full" />
                  <Skeleton className="my-2 h-3 w-4/5" />
                  <Skeleton className="h-8 w-24 max-w-full rounded-lg" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
