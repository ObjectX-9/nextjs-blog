import type { ReactNode } from "react";
import ArticleEditWorkspace from "./ArticleEditWorkspace";

export default function ArticleEditLayout({ children, params }: { children: ReactNode; params: { id: string } }) {
  return <ArticleEditWorkspace key={params.id} articleId={params.id}>{children}</ArticleEditWorkspace>;
}
