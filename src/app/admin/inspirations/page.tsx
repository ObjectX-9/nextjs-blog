"use client";

import AdminCardCover from "@/app/admin/components/AdminCardCover";
import { useState } from "react";
import type { IInspirationCreate } from "@/app/model/inspiration";
import { useRouter } from "next/navigation";
import { inspirationsBusiness } from "@/app/business/inspirations";
import {
  App as AntApp,
  Alert,
  Modal,
  Card,
  Button,
  Input,
  Upload,
  Tag,
  Space,
  Spin,
  Pagination,
  Popconfirm,
  Empty,
} from "antd";
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  SendOutlined,
} from "@ant-design/icons";
import AdminVideoPreview from "@/app/admin/components/AdminVideoPreview";
import { useAdminPagination } from "@/hooks/useAdminPagination";
import { RcFile } from "antd/es/upload";

const { TextArea } = Input;

// 快速发送灵感笔记的弹窗组件
const QuickInspirationDialog = ({
  onSubmit,
  open,
  onOpenChange,
}: {
  onSubmit: (data: { content: string; images: string[] }) => Promise<void>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { message } = AntApp.useApp();
  const [content, setContent] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploading, setUploading] = useState(0);
  const [submitError, setSubmitError] = useState("");
  const busy = isSubmitting || uploading > 0;

  const handleSubmit = async () => {
    if (!content.trim() || busy) return;

    setSubmitError("");
    setIsSubmitting(true);
    try {
      await onSubmit({ content, images });
      setContent("");
      setImages([]);
      onOpenChange(false);
    } catch (error) {
      console.error("Error submitting inspiration:", error);
      setSubmitError("发送失败，草稿已保留，可以重试。");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleImageUpload = async (file: RcFile) => {
    if (isSubmitting) return false;
    setUploading(count => count + 1);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("type", "inspirations");

      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`Upload failed: ${response.statusText}`);
      }

      const data = await response.json();
      if (!data.url) {
        throw new Error("Invalid response format");
      }

      setImages((prev) => [...prev, data.url]);
      return false; // 阻止 Upload 组件默认上传行为
    } catch (error) {
      console.error("Error uploading images:", error);
      message.error("图片上传失败");
      return false;
    } finally {
      setUploading(count => count - 1);
    }
  };

  return (
    <Modal
      title="快速发送灵感笔记"
      open={open}
      onCancel={() => { if (!busy) onOpenChange(false); }}
      maskClosable={!busy}
      footer={[
        <Button key="cancel" disabled={busy} onClick={() => onOpenChange(false)}>
          取消
        </Button>,
        <Button
          key="submit"
          type="primary"
          loading={isSubmitting}
          disabled={!content.trim() || busy}
          onClick={handleSubmit}
          icon={<SendOutlined />}
        >
          {uploading ? "等待图片上传" : "发送"}
        </Button>,
      ]}
      width={600}
    >
      {submitError && <Alert className="mb-4" type="error" showIcon message={submitError} />}
      <TextArea
        aria-label="笔记正文"
        disabled={isSubmitting}
        placeholder="写下你的想法..."
        value={content}
        onChange={(e) => setContent(e.target.value)}
        rows={4}
        className="mb-4"
      />

      <Upload
        disabled={isSubmitting}
        accept="image/*"
        listType="picture-card"
        fileList={images.map((url, index) => ({
          uid: `-${index}`,
          name: `image-${index}`,
          status: "done",
          url: url,
        }))}
        beforeUpload={handleImageUpload}
        onRemove={(file) => {
          setImages(images.filter((url) => url !== file.url));
          return true;
        }}
      >
        <div>
          <PlusOutlined />
          <div style={{ marginTop: 8 }}>上传图片</div>
        </div>
      </Upload>
    </Modal>
  );
};

async function loadPage(page: number, limit: number, signal: AbortSignal) {
  const { data, total } = await inspirationsBusiness.getAdminCards(page, limit, signal);
  return { items: data, total };
}

export default function InspirationManagement() {
  const { message } = AntApp.useApp();
  const { items: inspirations, loading, error, page, total, pageSize, setPage, refresh } = useAdminPagination(loadPage);
  const [quickPostOpen, setQuickPostOpen] = useState(false);
  const router = useRouter();

  // 快速发送灵感笔记
  const handleQuickPost = async (data: {
    content: string;
    images: string[];
  }) => {
    const inspirationData: IInspirationCreate = {
      title: data.content.substring(0, 50) || "快速笔记", // 使用内容的前50个字符作为标题
      content: data.content,
      images: data.images,
      status: "published",
    };

    await inspirationsBusiness.createInspiration(inspirationData);
    refresh(true);
    message.success("发送成功");
  };

  // 删除灵感笔记
  const handleDelete = async (id: string) => {
    try {
      await inspirationsBusiness.deleteInspiration(id);
      refresh();
      message.success("删除成功");
    } catch (error) {
      console.error("Error deleting inspiration:", error);
      message.error("删除失败");
    }
  };

  return (
    <div className="min-w-0">
      <div className="admin-page-heading">
        <h1>灵感笔记管理</h1>
        <Space>
          <Button
            onClick={() => setQuickPostOpen(true)}
            icon={<PlusOutlined />}
          >
            快速发送
          </Button>
          <Button
            type="primary"
            onClick={() => router.push("/admin/inspirations/new")}
            icon={<PlusOutlined />}
          >
            新建笔记
          </Button>
        </Space>
      </div>

      <QuickInspirationDialog
        open={quickPostOpen}
        onOpenChange={setQuickPostOpen}
        onSubmit={handleQuickPost}
      />

      {!!error && <Alert className="mb-4" type="error" showIcon message="无法加载灵感笔记" action={<Button onClick={() => refresh()}>重试</Button>} />}
      <Spin spinning={loading}>
      {!loading && !error && !inspirations.length && <Empty description="暂无灵感笔记" image={Empty.PRESENTED_IMAGE_SIMPLE} />}
      <div className="admin-card-grid grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {inspirations?.map((inspiration) => {
          const { image, video, bilibili } = inspiration;
          const videoPreview = video && (
            <AdminVideoPreview
              type={(video.isDouyin ?? /douyin\.com|iesdouyin\.com/i.test(video.url)) ? "douyin" : "file"}
              title={video.title}
              url={video.url}
              poster={video.thumbnail}
            />
          );
          const bilibiliPreview = bilibili && (
            <AdminVideoPreview
              type="bilibili"
              bvid={bilibili.bvid}
              page={bilibili.page}
              title={bilibili.title}
              poster={bilibili.cover}
            />
          );
          const cover = image ? <AdminCardCover src={image} alt={inspiration.title ? "" : "灵感图片"} />
            : (videoPreview || bilibiliPreview) && <AdminCardCover>{videoPreview || bilibiliPreview}</AdminCardCover>;
          return (
            <Card
              key={inspiration._id?.toString()}
              className="h-full flex flex-col overflow-hidden"
              cover={cover}
              bodyStyle={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                padding: "24px 24px 0",
              }}
              actions={[
                <Button
                  key="edit"
                  type="link"
                  icon={<EditOutlined />}
                  onClick={() =>
                    router.push(`/admin/inspirations/${inspiration._id}/edit`)
                  }
                >
                  编辑
                </Button>,
                <Popconfirm
                  key="delete"
                  title="确定要删除这条灵感笔记吗？"
                  onConfirm={() =>
                    handleDelete(inspiration._id?.toString() || "")
                  }
                  okText="确定"
                  cancelText="取消"
                >
                  <Button type="link" danger icon={<DeleteOutlined />}>
                    删除
                  </Button>
                </Popconfirm>,
              ]}
            >
              <div className="flex flex-col flex-1">
                <div className="flex-1">
                  {inspiration.title && (
                    <div className="text-lg font-medium mb-3">
                      {inspiration.title}
                    </div>
                  )}

                  {image && videoPreview && <div className="mb-3 overflow-hidden rounded-lg"><AdminCardCover>{videoPreview}</AdminCardCover></div>}

                  {bilibili && (
                    <div className="mb-3">
                      {(image || video) && <div className="mb-2 overflow-hidden rounded-lg"><AdminCardCover>{bilibiliPreview}</AdminCardCover></div>}
                      <div className="text-sm text-gray-500 truncate">
                        BV号: {bilibili.bvid}
                        {bilibili.title && ` | ${bilibili.title}`}
                      </div>
                    </div>
                  )}

                  <div className="text-gray-600 mb-3 line-clamp-3">
                    {inspiration.contentPreview}
                  </div>

                  {inspiration.tags && inspiration.tags.length > 0 && (
                    <div className="mb-3 flex flex-wrap gap-1">
                      {inspiration.tags.map((tag, index) => (
                        <Tag key={index} color="blue">
                          {tag}
                        </Tag>
                      ))}
                    </div>
                  )}
                </div>

                <div className="text-sm text-gray-500 pb-6">
                  <Space>
                    <span>浏览: {inspiration.views}</span>
                    <span>点赞: {inspiration.likes}</span>
                  </Space>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
      {total > pageSize && (
        <Pagination
          className="mt-6"
          current={page}
          pageSize={pageSize}
          total={total}
          showSizeChanger={false}
          onChange={setPage}
        />
      )}
      </Spin>
    </div>
  );
}
