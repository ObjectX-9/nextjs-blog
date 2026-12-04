"use client";

import { UploadOutlined } from "@ant-design/icons";
import { Upload } from "antd";
import type { RcFile } from "antd/es/upload";
import type { ReactNode } from "react";

type UploadProps = {
  file?: RcFile;
  disabled?: boolean;
  compact?: boolean;
  preview?: ReactNode;
  hint: string;
  onChange: (file?: RcFile) => void;
  onInvalid: (error: string) => void;
};

const uploadOptions = {
  zip: {
    label: "ZIP",
    accept: ".zip,application/zip",
    extension: /\.zip$/i,
    maxBytes: 8 * 1024 * 1024,
    error: "请选择小于或等于 8 MB 的 ZIP 文件。",
  },
  cover: {
    label: "封面图片",
    accept: ".png,.jpg,.jpeg,.webp,.gif,.avif",
    extension: /\.(png|jpe?g|webp|gif|avif)$/i,
    maxBytes: 4 * 1024 * 1024,
    error: "请选择不超过 4 MB 的 PNG、JPEG、WebP、GIF 或 AVIF 图片。",
  },
};

function SkillFileUpload({ kind, file, disabled, compact, preview, hint, onChange, onInvalid }: UploadProps & { kind: keyof typeof uploadOptions }) {
  const options = uploadOptions[kind];
  return (
    <Upload.Dragger
      accept={options.accept}
      maxCount={1}
      disabled={disabled}
      rootClassName={compact ? "[&_.ant-upload-btn]:!p-0" : undefined}
      listType={kind === "cover" ? "picture" : "text"}
      fileList={file ? [{
        uid: file.uid,
        name: file.name,
        size: file.size,
        ...(kind === "cover" && { type: file.type, originFileObj: file }),
      }] : []}
      onRemove={() => onChange()}
      beforeUpload={(candidate) => {
        if (!candidate.size || !options.extension.test(candidate.name) || candidate.size > options.maxBytes) {
          onInvalid(options.error);
          return Upload.LIST_IGNORE;
        }
        onChange(candidate);
        return false;
      }}
    >
      {compact ? (
        <div className="flex min-h-24 items-center gap-3 px-3 py-3 text-left">
          {preview ?? (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-base text-muted-foreground">
              <UploadOutlined aria-hidden />
            </span>
          )}
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground">{file || preview ? `替换 ${options.label}` : `选择或拖放 ${options.label}`}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{hint}</p>
          </div>
        </div>
      ) : (
        <>
          <p className="ant-upload-drag-icon"><UploadOutlined /></p>
          <p className="ant-upload-text">{file ? `点击或拖放以替换${options.label}` : `点击或拖放${options.label}到此处`}</p>
          <p className="ant-upload-hint">{hint}</p>
        </>
      )}
    </Upload.Dragger>
  );
}

export default function SkillZipUpload(props: UploadProps) {
  return <SkillFileUpload kind="zip" {...props} />;
}

export function SkillCoverUpload(props: UploadProps) {
  return <SkillFileUpload kind="cover" {...props} />;
}
