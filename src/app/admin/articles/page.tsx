import { Suspense } from "react";
import { redirect } from "next/navigation";
import { readAdminArticleTable } from "@/app/api/articles/admin-table-page";
import { ARTICLE_CATEGORY_OPTION_SORT, ARTICLE_CATEGORY_SORT } from "@/app/api/articles/list-options";
import { verifyAdmin } from "@/utils/auth";
import { articleCategoryDb } from "@/utils/db-instances";
import { articleFirstPage } from "../first-page-data";
import ArticlesClient from "./ArticlesClient";

export const dynamic = "force-dynamic";

async function InitialArticlesPage() {
  if (!(await verifyAdmin())) redirect("/login");

  try {
    const { page, limit } = articleFirstPage;
    const [table, categories] = await Promise.all([
      readAdminArticleTable({}, page, limit, ARTICLE_CATEGORY_SORT),
      articleCategoryDb.find({}, { projection: { name: 1, isAdminOnly: 1 }, sort: ARTICLE_CATEGORY_OPTION_SORT }),
    ]);
    return <ArticlesClient initialData={{ table, categories }} />;
  } catch {
    return <ArticlesClient />;
  }
}

export default function ArticlesPage() {
  if (process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_API_URL) return <ArticlesClient />;

  return (
    <Suspense fallback={
      <div className="admin-settings-panel" role="status" aria-label="正在加载文章">
        <div className="h-64 animate-pulse rounded-lg bg-muted" />
      </div>
    }>
      <InitialArticlesPage />
    </Suspense>
  );
}
