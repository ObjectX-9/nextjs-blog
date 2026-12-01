"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import MarkdownEditor, { preloadAdminMarkdownEditor } from "@/app/admin/components/AdminMarkdownEditor";
import {
  App as AntApp,
  Alert,
  Button,
  Modal,
  Spin,
} from "antd";

import "@/styles/markdown.css";

import { projectRequirementsBusiness } from "@/app/business/project-requirements";
import type { ProjectRequirementEditorMetadata } from "@/app/model/types/project-requirements";
import { readMarkdown } from "@/app/admin/components/readMarkdown";

const EditTechSolution = ({ params, searchParams }: { params: { id: string }; searchParams: { from?: string } }) => {
  const { message } = AntApp.useApp();
  const router = useRouter();
  const returnPath = searchParams.from === "admin" ? "/admin/project-requirements" : "/project-requirements";
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const savePending = useRef(false);
  const [content, setContent] = useState("");
  const [requirement, setRequirement] = useState<ProjectRequirementEditorMetadata | null>(null);
  const [initialContentState, setInitialContentState] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    preloadAdminMarkdownEditor();
    setFetching(true);
    setLoadError(false);

    projectRequirementsBusiness.getEditorMetadata(params.id, signal).then(async metadata => {
      const path = metadata.techSolutionOssPath;
      const markdown = path ? await readMarkdown(path, signal) : "";
      if (signal.aborted) return;
      setRequirement(metadata);
      setInitialContentState(markdown);
      setContent(markdown);
    }).catch(() => {
      if (!signal.aborted) setLoadError(true);
    }).finally(() => {
      if (!signal.aborted) setFetching(false);
    });

    return () => controller.abort();
  }, [params.id]);

  // 保存技术方案
  const handleSave = useCallback(async () => {
    if (!requirement || loadError || fetching || savePending.current || content === initialContentState) return;
    savePending.current = true;
    setSaveError("");

    try {
      setLoading(true);

      // 1. 上传 Markdown 内容到 OSS
      const markdownBlob = new Blob([content], {
        type: "text/markdown; charset=UTF-8",
      });
      const formData = new FormData();
      formData.append("file", markdownBlob, `tech-solution-${requirement._id}-${Date.now()}.md`);
      formData.append("type", "tech");

      const uploadResponse = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      if (!uploadResponse.ok) {
        const error = await uploadResponse.json();
        throw new Error(
          error.error || `上传文件失败: ${uploadResponse.status} ${uploadResponse.statusText}`
        );
      }

      const { url: ossPath } = await uploadResponse.json();

      // 2. 更新项目需求的技术方案路径
      await projectRequirementsBusiness.updateProjectRequirement(params.id, {
        techSolutionOssPath: ossPath,
      });

      message.success("技术方案保存成功");

      // 保存成功后返回
      router.push(returnPath);
    } catch (error) {
      console.error("保存失败:", error);
      setSaveError(error instanceof Error ? error.message : "保存失败，请重试");
    } finally {
      savePending.current = false;
      setLoading(false);
    }
  }, [content, requirement, params.id, router, loadError, fetching, initialContentState]);

  if (loadError) {
    return <Alert className="m-4" type="error" showIcon message="无法读取原有正文，请返回项目需求后重试。" action={<Button onClick={() => router.push(returnPath)}>返回</Button>} />;
  }

  if (!requirement || fetching) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-background">
      {/* 顶部工具栏 */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-4 py-3 sm:px-6">
        <div className="flex items-center gap-4 min-w-0">
          <h1 className="text-xl font-semibold text-gray-900 truncate">
            技术方案详情
          </h1>
          <div className="hidden md:flex items-center gap-2">
            <span className="text-gray-400">|</span>
            <span className="text-sm text-gray-600 truncate max-w-md" title={requirement.title}>
              {requirement.title}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-3 flex-shrink-0">
          <Button
            onClick={() => {
              if (content !== initialContentState) setConfirmDiscard(true);
              else router.push(returnPath);
            }}
            disabled={loading}
            size="middle"
            className="border-gray-300 hover:border-gray-400"
          >
            取消
          </Button>
          <Button
            type="primary"
            onClick={handleSave}
            loading={loading}
            disabled={content === initialContentState}
            size="middle"
          >
            {loading ? "保存中..." : "保存"}
          </Button>
        </div>
      </div>

      {/* 编辑器区域 */}
      <div className="flex-1 min-h-0 relative">
          <MarkdownEditor
            initialContent={initialContentState}
            onChange={setContent}
            showToc={true}
            documentTheme="github"
            className="w-full h-full"
          />
      </div>
      {saveError && <Alert className="m-4" type="error" showIcon message={saveError} />}
      <Modal title="放弃未保存的正文？" open={confirmDiscard} onCancel={() => setConfirmDiscard(false)} onOk={() => router.push(returnPath)} okText="放弃修改" okButtonProps={{ danger: true }} cancelText="继续编辑" />
    </div>
  );
};

export default EditTechSolution; 
