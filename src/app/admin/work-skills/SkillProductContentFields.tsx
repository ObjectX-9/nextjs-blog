"use client";

import { Input, Upload } from "antd";
import { ImagePlus, Plus, Upload as UploadIcon, X } from "lucide-react";
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import MarkdownRenderer from "@/components/customMdRender/LazyMarkdownRenderer";
import { Button } from "@/components/ui/button";
import type { SkillBestPractices } from "@/lib/work-skills";
import {
  skillProductImageExtension,
  skillProductImageMaxBytes,
  skillProductMediaDirectory,
  skillProductVideoExtension,
  skillProductVideoMaxBytes,
} from "@/lib/skill-product-media";
import "@/styles/markdown.css";

export default function SkillProductContentFields({
  introduction,
  onIntroductionChange,
  bestPractices,
  onBestPracticesChange,
  videoUrls,
  onVideoUrlsChange,
  onUploadingChange,
  disabled,
}: {
  introduction: string;
  onIntroductionChange: (value: string) => void;
  bestPractices: SkillBestPractices;
  onBestPracticesChange: (value: SkillBestPractices) => void;
  videoUrls: string[];
  onVideoUrlsChange: Dispatch<SetStateAction<string[]>>;
  onUploadingChange: Dispatch<SetStateAction<boolean>>;
  disabled?: boolean;
}) {
  const request = useRef<AbortController>();
  const [preview, setPreview] = useState(false);
  const [uploading, setUploading] = useState<"image" | "video">();
  const [uploadError, setUploadError] = useState("");

  useEffect(() => () => {
    if (request.current) {
      request.current.abort();
      onUploadingChange(false);
    }
  }, [onUploadingChange]);

  async function upload(files: File[], kind: "image" | "video") {
    if (request.current || disabled) return;
    const image = kind === "image";
    const extension = image ? skillProductImageExtension : skillProductVideoExtension;
    const limit = image ? skillProductImageMaxBytes : skillProductVideoMaxBytes;
    setUploadError("");
    if (files.some((file) => !extension.test(file.name) || !file.size || file.size > limit)) {
      setUploadError(image ? "请选择不超过 4 MB 的 PNG、JPEG、WebP、GIF 或 AVIF 图片。" : "请选择不超过 32 MB 的 MP4 或 WebM 视频。");
      return;
    }

    const controller = new AbortController();
    request.current = controller;
    setUploading(kind);
    onUploadingChange(true);
    try {
      for (const file of files) {
        const data = new FormData();
        data.set("file", file);
        data.set("directory", skillProductMediaDirectory);
        const response = await fetch("/api/upload", { method: "POST", body: data, signal: controller.signal });
        const result = await response.json().catch(() => null);
        if (!response.ok || typeof result?.url !== "string" || !result.url) {
          throw new Error(`「${file.name}」${result?.error || "上传失败，请重试。"}`);
        }
        if (controller.signal.aborted) return;
        const url: string = result.url;
        if (image) {
          const markdown = `${introduction.trimEnd()}

![产品示意图](${url})`.trimStart();
          if (markdown.length > 4000) throw new Error("添加图片后详情会超过 4000 字，请缩短介绍后重试。");
          onIntroductionChange(markdown);
        } else {
          onVideoUrlsChange((current) => {
            const blank = current.findIndex((value) => !value.trim());
            return blank === -1 ? [...current, url] : current.map((value, index) => index === blank ? url : value);
          });
        }
      }
    } catch (error) {
      if (!controller.signal.aborted) setUploadError(error instanceof Error ? error.message : "上传失败，请重试。");
    } finally {
      if (!controller.signal.aborted) {
        request.current = undefined;
        setUploading(undefined);
        onUploadingChange(false);
      }
    }
  }

  const controlsDisabled = disabled || Boolean(uploading);

  return (
    <div className="space-y-4 rounded-xl border border-border p-3.5 sm:p-4">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="skill-product-introduction" className="text-sm font-medium">产品详情介绍</label>
          <div className="flex flex-wrap gap-2">
            <Upload accept=".png,.jpg,.jpeg,.webp,.gif,.avif" disabled={controlsDisabled} showUploadList={false}
              beforeUpload={(file) => { void upload([file], "image"); return Upload.LIST_IGNORE; }}>
              <Button type="button" variant="outline" size="sm" className="gap-1.5" disabled={controlsDisabled}>
                <ImagePlus size={15} aria-hidden="true" /> {uploading === "image" ? "上传中…" : "添加图片"}
              </Button>
            </Upload>
            <Button type="button" variant="ghost" size="sm" aria-pressed={preview} onClick={() => setPreview((current) => !current)}>
              {preview ? "继续编辑" : "预览"}
            </Button>
          </div>
        </div>
        {preview ? (
          <div className="min-h-28 rounded-lg border border-border bg-background px-3 py-2">
            {introduction.trim() ? <MarkdownRenderer content={introduction} /> : <p className="text-sm text-muted-foreground">还没有填写产品介绍。</p>}
          </div>
        ) : (
          <Input.TextArea id="skill-product-introduction" required value={introduction}
            onChange={(event) => onIntroductionChange(event.target.value)} disabled={controlsDisabled}
            rows={5} maxLength={4000} showCount placeholder="介绍适用场景、输入素材和交付结果。支持 Markdown。" />
        )}
        <p className="text-xs leading-relaxed text-muted-foreground">详情公开展示。可添加多张图片，每张最大 4 MB。</p>
      </div>
      <section aria-labelledby="skill-best-practices-label" className="space-y-2 border-t border-border pt-4">
        <h3 className="text-sm font-medium" id="skill-best-practices-label">最佳实践（可选）</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1 text-sm">
            <span>生图工具与用法</span>
            <Input.TextArea value={bestPractices.image} rows={3} maxLength={240} disabled={controlsDisabled}
              placeholder="例如用 ImageGen 生成动作关键帧。"
              onChange={(event) => onBestPracticesChange({ ...bestPractices, image: event.target.value })} />
          </label>
          <label className="block space-y-1 text-sm">
            <span>生视频模型与用法</span>
            <Input.TextArea value={bestPractices.video} rows={3} maxLength={240} disabled={controlsDisabled}
              placeholder="例如用 Wan 3.0 将关键帧生成动作视频。"
              onChange={(event) => onBestPracticesChange({ ...bestPractices, video: event.target.value })} />
          </label>
        </div>
      </section>
      <div className="space-y-2 border-t border-border pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium">示例视频</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" className="gap-1.5" disabled={controlsDisabled}
              onClick={() => onVideoUrlsChange((current) => [...current, ""])}>
              <Plus size={15} aria-hidden="true" /> 添加链接
            </Button>
            <Upload multiple accept=".mp4,.webm,video/mp4,video/webm" disabled={controlsDisabled} showUploadList={false}
              beforeUpload={(file, files) => {
                if (file.uid === files[0]?.uid) void upload(files, "video");
                return Upload.LIST_IGNORE;
              }}>
              <Button type="button" variant="outline" size="sm" className="gap-1.5" disabled={controlsDisabled}>
                <UploadIcon size={15} aria-hidden="true" /> {uploading === "video" ? "上传中…" : "上传视频"}
              </Button>
            </Upload>
          </div>
        </div>
        {videoUrls.length > 0 && (
          <ol className="space-y-2">
            {videoUrls.map((url, index) => (
              <li key={index} className="flex min-w-0 items-center gap-2">
                <span aria-hidden="true" className="w-6 shrink-0 text-center text-xs tabular-nums text-muted-foreground">{index + 1}</span>
                <Input aria-label={`第 ${index + 1} 个视频地址`} value={url}
                  onChange={(event) => {
                    const value = event.target.value;
                    onVideoUrlsChange((current) => current.map((source, position) => position === index ? value : source));
                  }}
                  maxLength={2048} disabled={controlsDisabled} placeholder="B 站视频地址或 HTTPS 视频直链" />
                <Button type="button" variant="ghost" size="icon" className="h-8 w-8 shrink-0" disabled={controlsDisabled}
                  aria-label={`移除第 ${index + 1} 个视频`}
                  onClick={() => onVideoUrlsChange((current) => current.filter((_, position) => position !== index))}>
                  <X size={15} aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ol>
        )}
        <p className="text-xs leading-relaxed text-muted-foreground">支持批量上传 MP4 或 WebM，每个文件最大 32 MB。视频按上方顺序展示。</p>
      </div>
      {uploadError && <p role="alert" className="text-sm text-destructive">{uploadError}</p>}
    </div>
  );
}
