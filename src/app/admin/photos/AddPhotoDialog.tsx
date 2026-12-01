"use client";

import { useState, useEffect, useRef } from "react";
import { App as AntApp, Alert, Button, Collapse, Input, Modal, Upload, type UploadProps } from 'antd';
import { UploadOutlined } from '@ant-design/icons';
import Image from 'next/image';
import type { IPhoto } from "@/app/model/photo";
import { photosBusiness } from "@/app/business/photos";

const { Panel } = Collapse;

function createPhotoDraft(): IPhoto {
  return { src: "", width: 4, height: 3, title: "", location: "", exif: {}, date: new Date().toISOString().split("T")[0] };
}

export default function AddPhotoDialog({ open, onClose, onClosed, onAdded }: {
  open: boolean;
  onClose: () => void;
  onClosed: () => void;
  onAdded: () => void;
}) {
  const { message } = AntApp.useApp();
  const [newPhoto, setNewPhoto] = useState<IPhoto>(createPhotoDraft);
  const [photoError, setPhotoError] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const analysisRequest = useRef<AbortController | null>(null);

  useEffect(() => () => analysisRequest.current?.abort(), []);
  useEffect(() => {
    if (previewUrl) return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  // 注意：EXIF信息现在只在上传时提取，不支持对已上传照片的后续提取

  const uploadFile = async (file: File) => {
    setIsUploading(true);
    try {
      console.log("Uploading file:", {
        name: file.name,
        type: file.type,
        size: file.size,
        lastModified: file.lastModified,
      });

      const formData = new FormData();
      formData.append("file", file);
      formData.append("path", "images/photos");

      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response
          .json()
          .catch(() => ({ error: "Unknown error" }));
        console.error("Upload response error:", {
          status: response.status,
          statusText: response.statusText,
          error: errorData,
        });
        throw new Error(
          errorData.error || `Upload failed with status: ${response.status}`
        );
      }

      const data = await response.json();
      if (!data.url) {
        throw new Error("No URL returned from upload");
      }
      return data.url;
    } catch (error: any) {
      console.error("Error uploading file:", error);
      throw error;
    } finally {
      setIsUploading(false);
    }
  };

  const compressImage = async (file: File): Promise<File> => {
    const options = {
      maxSizeMB: 1.9,
      maxWidthOrHeight: 1920,
      useWebWorker: true,
      fileType: file.type as string,
      initialQuality: 0.8,
      onProgress: (progress: number) => {
        console.log('压缩进度：', progress);
      }
    };

    try {
      const { default: imageCompression } = await import('browser-image-compression');
      let compressedFile = await imageCompression(file, options);

      let quality = 0.8;
      while (compressedFile.size > 1.9 * 1024 * 1024 && quality > 0.1) {
        quality -= 0.1;
        options.initialQuality = quality;
        console.log(`尝试使用质量 ${quality.toFixed(2)} 重新压缩`);
        compressedFile = await imageCompression(file, options);
      }

      const resultFile = new File(
        [compressedFile],
        file.name,
        { type: file.type }
      );

      console.log("原始文件大小:", (file.size / 1024 / 1024).toFixed(2), "MB");
      console.log("压缩后文件大小:", (resultFile.size / 1024 / 1024).toFixed(2), "MB");
      console.log("最终压缩质量:", quality.toFixed(2));

      if (resultFile.size > 2 * 1024 * 1024) {
        throw new Error("无法将图片压缩到2MB以下，请选择较小的图片");
      }

      return resultFile;
    } catch (error: any) {
      console.error("压缩图片时出错:", error);
      throw new Error(error.message || "图片压缩失败");
    }
  };

  const getImageDimensions = (
    url: string
  ): Promise<{ width: number; height: number }> => {
    return new Promise((resolve, reject) => {
      const img = new window.Image();
      img.onload = () => {
        resolve({
          width: img.width,
          height: img.height,
        });
      };
      img.onerror = () => {
        reject(new Error("Failed to load image"));
      };
      img.src = url;
    });
  };

  const handleFileSelect = async (file: File) => {
    if (!file.type.startsWith("image/")) return;

    analysisRequest.current?.abort();
    const controller = new AbortController();
    const { signal } = controller;
    analysisRequest.current = controller;
    setIsAnalyzing(true);

    try {
      setSelectedFile(file);
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);

      const defaultTitle = file.name.replace(/\.[^/.]+$/, "");
      message.info("正在分析EXIF信息和影调特征...");
      const formData = new FormData();
      formData.append('file', file);
      const analysisResult = fetch('/api/image-analysis?includeExif=true', {
        method: 'POST', body: formData, signal,
      }).then(async (response): Promise<{ exif?: IPhoto['exif']; analysis?: IPhoto['imageAnalysis'] }> => {
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || "照片分析失败");
        return result.data;
      }).catch(error => {
        if (!signal.aborted) console.error("分析出错:", error);
        return {};
      });

      const [dimensions, { exif, analysis: imageAnalysis }] = await Promise.all([
        getImageDimensions(url), analysisResult,
      ]);
      if (signal.aborted) return;

      setNewPhoto((prev) => ({
        ...prev,
        width: dimensions.width,
        height: dimensions.height,
        title: prev.title || defaultTitle,
        exif: exif ?? {},
        imageAnalysis,
      }));

      if (imageAnalysis && exif) {
        message.success(`照片已选择，EXIF信息和影调分析完成（识别为：${imageAnalysis.toneAnalysis.type}）`);
      } else if (imageAnalysis) {
        message.warning(`影调分析完成（识别为：${imageAnalysis.toneAnalysis.type}），EXIF信息提取失败`);
      } else if (exif) {
        message.warning("EXIF信息分析完成，影调分析失败");
      } else {
        message.warning("照片已选择，但信息分析失败");
      }

    } catch (error: any) {
      if (!signal.aborted) {
        controller.abort();
        setSelectedFile(null);
        setPreviewUrl("");
        console.error("Error processing image:", error);
        message.error(error.message || "处理图片时出错");
      }
    } finally {
      if (analysisRequest.current === controller) {
        analysisRequest.current = null;
        setIsAnalyzing(false);
      }
    }
  };

  const resetPhotoDraft = () => {
    analysisRequest.current?.abort();
    analysisRequest.current = null;
    setIsAnalyzing(false);
    setSelectedFile(null);
    setPreviewUrl("");
    setNewPhoto(createPhotoDraft());
    setPhotoError("");
  };

  const closeAddPhoto = () => {
    if (isUploading || isCompressing) return;
    resetPhotoDraft();
    onClose();
  };

  const handleAddPhoto = async () => {
    if (isAnalyzing || isUploading || isCompressing) return;
    if (!selectedFile) {
      message.error("请选择要上传的图片");
      return;
    }

    if (!newPhoto.title.trim()) {
      message.error("请输入照片标题");
      return;
    }

    setPhotoError("");
    try {
      setIsCompressing(true);
      setIsUploading(true);

      let fileToUpload = selectedFile;
      if (selectedFile.size > 1.9 * 1024 * 1024) {
        try {
          fileToUpload = await compressImage(selectedFile);
        } catch (error: any) {
          throw new Error(`图片压缩失败: ${error.message}`);
        }
      }

      const url = await uploadFile(fileToUpload);
      console.log("文件上传成功:", url);

      // 准备提交的照片数据，如果没有地点则提供默认值
      const photoToAdd = {
        ...newPhoto,
        src: url,
        title: newPhoto.title.trim(),
        location: newPhoto.location.trim() || "未知地点",
      };

      console.log("准备提交的照片数据:", photoToAdd);
      console.log("是否包含EXIF:", !!(photoToAdd.exif && Object.keys(photoToAdd.exif).length > 0));
      console.log("是否包含影调分析:", !!photoToAdd.imageAnalysis);
      if (photoToAdd.imageAnalysis) {
        console.log("影调分析类型:", photoToAdd.imageAnalysis.toneAnalysis.type);
      }

      const createdPhoto = await photosBusiness.createPhoto(photoToAdd);
      console.log("照片添加成功:", createdPhoto);

      // EXIF信息和影调分析已经在文件选择时分析完成，无需再次提取
      const hasExif = photoToAdd.exif && Object.keys(photoToAdd.exif).length > 0;
      const hasImageAnalysis = photoToAdd.imageAnalysis;

      if (hasExif && hasImageAnalysis) {
        message.success(`照片添加成功！包含EXIF信息和影调分析（${hasImageAnalysis.toneAnalysis.type}）`);
      } else if (hasImageAnalysis) {
        message.success(`照片添加成功！包含影调分析（${hasImageAnalysis.toneAnalysis.type}）`);
      } else if (hasExif) {
        message.success("照片添加成功，包含EXIF信息");
      } else {
        message.success("照片添加成功");
      }

      onAdded();
      resetPhotoDraft();
      onClose();
    } catch (error: any) {
      console.error("Error adding photo:", error);
      setPhotoError(error.message || "添加照片失败，请重试。");
    } finally {
      setIsCompressing(false);
      setIsUploading(false);
    }
  };

  const uploadProps: UploadProps = {
    beforeUpload: (file) => {
      handleFileSelect(file);
      return false;
    },
    showUploadList: false,
  };

  return (
    <Modal
      title="添加照片"
      open={open}
      onCancel={closeAddPhoto}
      afterClose={onClosed}
      maskClosable={false}
      footer={[
        <Button key="cancel" onClick={closeAddPhoto} disabled={isUploading || isCompressing}>
          取消
        </Button>,
        <Button
          key="submit"
          type="primary"
          onClick={handleAddPhoto}
          disabled={isUploading || isCompressing || isAnalyzing || !selectedFile || !newPhoto.title.trim()}
          loading={isUploading || isCompressing}
        >
          添加照片
        </Button>,
      ]}
      width={600}
    >
      <div className="space-y-4">
        {photoError && <Alert type="error" showIcon message={photoError} />}
        <div>
          <Upload.Dragger {...uploadProps} disabled={isUploading || isCompressing}>
            {!previewUrl ? (
              <>
                <p className="ant-upload-drag-icon">
                  <UploadOutlined />
                </p>
                <p className="ant-upload-text">点击选择图片或拖拽到此处</p>
                <p className="ant-upload-hint">支持 PNG、JPG、GIF 格式，最大 10MB，选择后自动分析EXIF信息和影调特征</p>
              </>
            ) : (
              <div className="relative">
                <Image
                  src={previewUrl}
                  alt="Preview"
                  width={192}
                  height={192}
                  className="mx-auto max-h-48 rounded-lg object-contain"
                  priority
                />
                {(isUploading || isCompressing) && (
                  <div className="absolute inset-0 flex items-center justify-center bg-white bg-opacity-80">
                    <div className="text-center">
                      <div className="ant-spin ant-spin-spinning">
                        <span className="ant-spin-dot">
                          <i className="ant-spin-dot-item"></i>
                          <i className="ant-spin-dot-item"></i>
                          <i className="ant-spin-dot-item"></i>
                          <i className="ant-spin-dot-item"></i>
                        </span>
                      </div>
                      <p className="mt-2 text-sm text-gray-600">
                        {isCompressing ? "正在压缩..." : "正在上传..."}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </Upload.Dragger>
        </div>

        <div>
          <Input
            placeholder="请输入标题"
            value={newPhoto.title}
            onChange={(e) => setNewPhoto({ ...newPhoto, title: e.target.value })}
            disabled={isUploading || isCompressing}
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1 text-gray-700">
            拍摄地点 <span className="text-gray-400">{"如未填写将显示为未知地点"}</span>
          </label>
          <Input
            placeholder="请输入拍摄地点，如：北京天安门、西湖、家中等"
            value={newPhoto.location}
            onChange={(e) => setNewPhoto({ ...newPhoto, location: e.target.value })}
          />
        </div>

        <div className="flex gap-4">
          <Input
            type="number"
            placeholder="宽度"
            value={newPhoto.width}
            readOnly
            disabled
          />
          <Input
            type="number"
            placeholder="高度"
            value={newPhoto.height}
            readOnly
            disabled
          />
          <Input
            type="date"
            placeholder="拍摄日期"
            value={newPhoto.date}
            onChange={(e) => setNewPhoto({ ...newPhoto, date: e.target.value })}
          />
        </div>

        {/* EXIF信息和影调分析展示 */}
        {((newPhoto.exif && Object.keys(newPhoto.exif).length > 0) || newPhoto.imageAnalysis) && (
          <Collapse size="small">
            {newPhoto.exif && Object.keys(newPhoto.exif).length > 0 && (
              <Panel header="📸 EXIF 拍摄信息" key="exif">
                <div className="grid grid-cols-2 gap-2 text-sm">
                  {newPhoto.exif.Make && newPhoto.exif.Model && (
                    <div><strong>相机:</strong> {newPhoto.exif.Make} {newPhoto.exif.Model}</div>
                  )}
                  {newPhoto.exif.LensModel && (
                    <div><strong>镜头:</strong> {newPhoto.exif.LensModel}</div>
                  )}
                  {newPhoto.exif.FocalLength && (
                    <div><strong>焦距:</strong> {newPhoto.exif.FocalLength}</div>
                  )}
                  {newPhoto.exif.Aperture && (
                    <div><strong>光圈:</strong> f/{newPhoto.exif.Aperture}</div>
                  )}
                  {newPhoto.exif.ShutterSpeed && (
                    <div><strong>快门:</strong> {newPhoto.exif.ShutterSpeed}</div>
                  )}
                  {newPhoto.exif.ISO && (
                    <div><strong>ISO:</strong> {newPhoto.exif.ISO}</div>
                  )}
                  {newPhoto.exif.Flash && (
                    <div><strong>闪光灯:</strong> {newPhoto.exif.Flash}</div>
                  )}
                  {newPhoto.exif.WhiteBalance && (
                    <div><strong>白平衡:</strong> {newPhoto.exif.WhiteBalance}</div>
                  )}
                </div>
              </Panel>
            )}
            {newPhoto.imageAnalysis && (
              <Panel header="🎨 影调分析结果" key="imageAnalysis">
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <strong>影调类型:</strong>
                    <span className="text-blue-600 font-medium">{newPhoto.imageAnalysis.toneAnalysis.type}</span>
                  </div>
                  <div className="flex justify-between">
                    <strong>置信度:</strong>
                    <span>{Math.round(newPhoto.imageAnalysis.toneAnalysis.confidence * 100)}%</span>
                  </div>
                  <div className="flex justify-between">
                    <strong>影调记号:</strong>
                    <span className="font-mono">{newPhoto.imageAnalysis.toneAnalysis.notation}</span>
                  </div>
                  <div className="flex justify-between">
                    <strong>平均亮度:</strong>
                    <span>{newPhoto.imageAnalysis.brightness.average}/255</span>
                  </div>
                  <div className="flex justify-between">
                    <strong>亮度范围:</strong>
                    <span>{newPhoto.imageAnalysis.brightness.min}-{newPhoto.imageAnalysis.brightness.max}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 mt-2 pt-2 border-t">
                    <div className="text-center">
                      <div className="text-xs text-gray-500">低调区域</div>
                      <div className="font-medium">{newPhoto.imageAnalysis.toneAnalysis.zones.low}%</div>
                    </div>
                    <div className="text-center">
                      <div className="text-xs text-gray-500">中调区域</div>
                      <div className="font-medium">{newPhoto.imageAnalysis.toneAnalysis.zones.mid}%</div>
                    </div>
                    <div className="text-center">
                      <div className="text-xs text-gray-500">高调区域</div>
                      <div className="font-medium">{newPhoto.imageAnalysis.toneAnalysis.zones.high}%</div>
                    </div>
                  </div>
                </div>
              </Panel>
            )}
          </Collapse>
        )}
      </div>
    </Modal>
  );
}
