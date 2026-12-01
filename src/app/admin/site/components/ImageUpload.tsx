import { useRef } from "react";
import { Button, Form, Input } from "antd";
import { UploadOutlined } from "@ant-design/icons";
import Image from "next/image";
import { FileState } from "../types";

interface ImageUploadProps {
  field: string;
  label: string;
  value: string;
  isEditing: boolean;
  fileState: FileState;
  handleInputChange: (field: string, value: string) => void;
  handleFileSelect: (field: string, file: File) => void;
  handleRemoveFile: (field: string) => void;
}

export function ImageUpload({
  field,
  label,
  value,
  isEditing,
  fileState,
  handleInputChange,
  handleFileSelect,
  handleRemoveFile,
}: ImageUploadProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const inputId = `site-image-${field.replace(".", "-")}`;
  const selectedFile = fileState.selectedFiles[field];
  const previewUrl = fileState.previewUrls[field] || value;
  const optimizedPreview = previewUrl?.startsWith('/uploads/')
    || /^https:\/\/next-blog\.oss-cn-beijing\.aliyuncs\.com(?:\/|$)/i.test(previewUrl);

  return (
    <Form.Item label={label} htmlFor={inputId}>
      <div className="site-settings-image">
        {previewUrl && (
          <Image
            src={previewUrl}
            alt={label}
            width={56}
            height={56}
            className="site-settings-image-preview"
            unoptimized={!optimizedPreview}
          />
        )}
        <div className="min-w-0 flex-1 space-y-2">
          <Input
            id={inputId}
            value={value}
            onChange={(event) => handleInputChange(field, event.target.value)}
            readOnly={!isEditing || !!selectedFile}
            placeholder={isEditing ? "输入图片地址" : "未设置"}
          />
          {isEditing && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInput}
                type="file"
                accept="image/*"
                hidden
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  if (file) handleFileSelect(field, file);
                  event.currentTarget.value = "";
                }}
              />
              <Button
                icon={<UploadOutlined />}
                size="small"
                aria-label={`选择${label}图片`}
                onClick={() => fileInput.current?.click()}
              >
                {selectedFile ? "更换图片" : "选择图片"}
              </Button>
              {selectedFile && (
                <Button type="text" size="small" onClick={() => handleRemoveFile(field)} aria-label={`撤销${label}图片选择`}>
                  撤销选择
                </Button>
              )}
            </div>
          )}
          {selectedFile && (
            <p className="break-all text-xs text-muted-foreground">待保存 · {selectedFile.name}</p>
          )}
        </div>
      </div>
    </Form.Item>
  );
}
