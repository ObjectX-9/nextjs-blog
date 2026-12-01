"use client";

import { useEffect, useState, useTransition, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AdminEditorLoading } from "@/app/admin/components/AdminMarkdownEditor";
import { OpenArticleContentContext } from "./article-edit-context";

type EditorComponents = {
  ContentEditor: typeof import("./content/ArticleContentEditor")["default"];
  MarkdownEditor: typeof import("@/components/customMdRender/components/MarkdownEditor")["MarkdownEditor"];
};
export default function ArticleEditWorkspace({ articleId, children }: { articleId: string; children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [openingEditor, setOpeningEditor] = useState(false);
  const [isNavigating, startNavigation] = useTransition();
  const [editors, setEditors] = useState<EditorComponents | null>(null);
  const [editorLoadError, setEditorLoadError] = useState(false);
  const metadataPath = `/admin/articles/edit/${articleId}`;
  const contentPath = `${metadataPath}/content`;
  const showEditor = pathname === contentPath || (openingEditor && isNavigating);

  useEffect(() => {
    if (!showEditor || editors) return;
    let active = true;
    setEditorLoadError(false);
    const loadContentEditor = import("./content/ArticleContentEditor").then(module => {
      if (active) module.preloadArticleContent(articleId);
      return module.default;
    });
    Promise.all([loadContentEditor, import("@/components/customMdRender/components/MarkdownEditor")])
      .then(([ContentEditor, { MarkdownEditor }]) => {
        if (active) setEditors({ ContentEditor, MarkdownEditor });
      })
      .catch(() => { if (active) setEditorLoadError(true); });
    return () => { active = false; };
  }, [articleId, editors, showEditor]);

  const openContent = () => {
    setOpeningEditor(true);
    startNavigation(() => router.push(contentPath));
  };

  const returnToMetadata = () => {
    setOpeningEditor(false);
    router.push(metadataPath);
  };

  return (
    <OpenArticleContentContext.Provider value={openContent}>
      <div hidden={showEditor} className={showEditor ? "hidden" : "contents"}>{children}</div>
      {showEditor && (
        <div className="fixed inset-0 bg-white">
          {editors ? (
            <editors.ContentEditor
              articleId={articleId}
              MarkdownEditor={editors.MarkdownEditor}
              onReturn={returnToMetadata}
              routePending={pathname !== contentPath}
            />
          ) : editorLoadError ? (
            <div className="m-4 flex flex-wrap items-center gap-3">
              <p role="alert">无法加载编辑器，请返回后重试。</p>
              <button type="button" className="admin-action border border-input px-4 py-2 text-sm font-medium" onClick={returnToMetadata}>返回</button>
            </div>
          ) : <AdminEditorLoading label="正在加载文章内容…" />}
        </div>
      )}
    </OpenArticleContentContext.Provider>
  );
}
