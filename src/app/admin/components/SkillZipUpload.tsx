"use client";

import { UploadOutlined } from "@ant-design/icons";
import { Upload } from "antd";
import type { RcFile } from "antd/es/upload";

export default function SkillZipUpload({ file, disabled, hint, onChange, onInvalid }: {
  file?: RcFile;
  disabled?: boolean;
  hint: string;
  onChange: (file?: RcFile) => void;
  onInvalid: (error: string) => void;
}) {
  return (
    <Upload.Dragger
      accept=".zip,application/zip"
      maxCount={1}
      disabled={disabled}
      fileList={file ? [{ uid: file.uid, name: file.name, size: file.size }] : []}
      onRemove={() => onChange()}
      beforeUpload={(candidate) => {
        if (!candidate.size || !/\.zip$/i.test(candidate.name) || candidate.size > 8 * 1024 * 1024) {
          onInvalid("请选择小于或等于 8 MB 的 ZIP 文件。");
          return Upload.LIST_IGNORE;
        }
        onChange(candidate);
        return false;
      }}
    >
      <p className="ant-upload-drag-icon"><UploadOutlined /></p>
      <p className="ant-upload-text">{file ? "点击或拖放以替换 ZIP" : "点击或拖放 ZIP 到此处"}</p>
      <p className="ant-upload-hint">{hint}</p>
    </Upload.Dragger>
  );
}
