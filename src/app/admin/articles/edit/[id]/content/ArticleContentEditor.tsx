"use client";

import { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { AdminEditorLoading } from "@/app/admin/components/AdminMarkdownEditor";
import { Button } from "@/components/ui/button";

import { ArticleStatus } from "@/app/model/article";
import "@/styles/markdown.css";
import { articlesService } from "@/app/business/articles";
import { loadArticleContent } from "../article-content-preload";
import type { ArticleContentSettings } from "./ArticleContentSettingsDialog";

export { preloadArticleContent } from "../article-content-preload";

const loadingDialog = () => (
  <div className="fixed inset-0 z-50 bg-background/70">
    <AdminEditorLoading label="正在加载弹窗…" />
  </div>
);
const ArticleContentSettingsDialog = dynamic(() => import("./ArticleContentSettingsDialog"), { loading: loadingDialog });
const DiscardChangesDialog = dynamic(() => import("antd/es/modal"), { loading: loadingDialog });

function preloadArticleContentSettings() {
  void import("./ArticleContentSettingsDialog").catch(() => {});
}

type ArticleContentEditorProps = {
  articleId: string;
  onReturn: () => void;
  MarkdownEditor: typeof import("@/components/customMdRender/components/MarkdownEditor")["MarkdownEditor"];
  routePending: boolean;
};

const ArticleContentEditor = ({ articleId, MarkdownEditor, onReturn, routePending }: ArticleContentEditorProps) => {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const savePending = useRef(false);
  const [saveError, setSaveError] = useState("");
  const [confirmDiscard, setConfirmDiscard] = useState<boolean | null>(null);
  const [content, setContent] = useState("");
  const [showSettingsDialog, setShowSettingsDialog] = useState<boolean | null>(null);
  const [articleSettings, setArticleSettings] = useState<ArticleContentSettings>({
    title: "",
    categoryId: "",
    status: ArticleStatus.DRAFT,
  });
  const [initialContentState, setInitialContentState] = useState("");
  const hasPendingDraft = routePending && content !== initialContentState;

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError(false);
    loadArticleContent(articleId, controller.signal).then(response => {
      if (controller.signal.aborted) return;
      const articleContent = response.content || "";
      const settings = {
        title: response.title || "",
        categoryId: response.categoryId || "",
        status: response.status || ArticleStatus.DRAFT,
      };
      setInitialContentState(articleContent);
      setContent(articleContent);
      setArticleSettings(settings);
    }).catch(() => {
      if (!controller.signal.aborted) setLoadError(true);
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [articleId]);

  useEffect(() => {
    if (!hasPendingDraft) return;
    const preventUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", preventUnload);
    return () => window.removeEventListener("beforeunload", preventUnload);
  }, [hasPendingDraft]);

  // 打开设置对话框
  const handleSave = () => {
    if (!content.trim()) return;
    setSaveError("");
    setShowSettingsDialog(true);
  };

  // 保存文章
  const saveArticle = async (formValues: ArticleContentSettings) => {
    if (savePending.current) return false;
    savePending.current = true;
    setSaving(true);
    setSaveError("");
    try {

      // 1. 上传 Markdown 内容到 OSS
      const markdownBlob = new Blob([content], {
        type: "text/markdown; charset=UTF-8",
      });
      const formData = new FormData();
      formData.append("file", markdownBlob, `${Date.now()}.md`);
      formData.append("type", "tech");

      const uploadResponse = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      if (!uploadResponse.ok) {
        const error = await uploadResponse.json();
        console.error("上传失败详情:", {
          status: uploadResponse.status,
          statusText: uploadResponse.statusText,
          error: error,
        });
        throw new Error(
          error.error ||
          `上传文件失败: ${uploadResponse.status} ${uploadResponse.statusText}`
        );
      }

      const { url: ossPath } = await uploadResponse.json();

      // 2. 保存文章信息
      const response = await articlesService.updateArticle(articleId, {
        title: formValues.title,
        content,
        ossPath,
        categoryId: formValues.categoryId,
        status: formValues.status,
        updatedAt: new Date().toISOString(),
      });

      if (!response) throw new Error("保存失败，请重试");
      setShowSettingsDialog(false);
      router.push("/admin/articles");
      return true;
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "保存失败，请重试");
      return false;
    } finally {
      savePending.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="flex h-dvh flex-col">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b bg-background px-4 py-3 sm:px-6">
        <h1 className="min-w-0 break-words text-lg font-semibold">{articleSettings.title || "编辑文章内容"}</h1>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" className="admin-action" disabled={saving} onClick={() => {
            if (content !== initialContentState) setConfirmDiscard(true);
            else onReturn();
          }}>返回</Button>
          <Button
            type="button"
            className="admin-action"
            onClick={handleSave}
            onPointerEnter={preloadArticleContentSettings}
            onFocus={preloadArticleContentSettings}
            disabled={loading || loadError || saving || !content.trim()}
            aria-busy={saving}
          >
            保存
          </Button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-auto">
        {loading ? (
          <AdminEditorLoading label="正在加载文章内容…" />
        ) : loadError ? (
          <div role="alert" className="m-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-red-700">
            无法加载文章内容，请返回后重试。
          </div>
        ) : (
          <MarkdownEditor initialContent={initialContentState} onChange={setContent} />
        )}
      </div>

      {showSettingsDialog !== null && (
        <ArticleContentSettingsDialog
          key={articleId}
          open={showSettingsDialog}
          initialValues={articleSettings}
          saving={saving}
          saveError={saveError}
          onCancel={() => setShowSettingsDialog(false)}
          onSave={saveArticle}
        />
      )}
      {confirmDiscard !== null && (
        <DiscardChangesDialog
          title="放弃未保存的正文修改？"
          open={confirmDiscard}
          onCancel={() => setConfirmDiscard(false)}
          onOk={onReturn}
          okText="放弃修改"
          okButtonProps={{ danger: true }}
          cancelText="继续编辑"
        />
      )}
    </div>
  );
};

export default ArticleContentEditor;
