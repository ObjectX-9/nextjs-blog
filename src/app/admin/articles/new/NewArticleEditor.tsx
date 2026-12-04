'use client';

import { useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import MarkdownEditor from "@/app/admin/components/AdminMarkdownEditor";
import { ArticleStatus } from '@/app/model/article';
import { App as AntApp, Alert, Button, Modal, Input, Select, Space, Typography } from 'antd';
import { articlesService } from '@/app/business/articles';
import { getCollectionCategoryName } from '@/app/articles/components/collection-category-name';
import "@/styles/markdown.css";
import { useArticleCategoryOptions } from "../useArticleCategoryOptions";

const { Title } = Typography;
const { Option } = Select;

const initialContent = `# 开始编写你的技术文档...`;

// 从 Markdown 内容中提取标题
function extractTitle(content: string): string {
  const titleMatch = content.match(/^#\s+(.+)$/m);
  return titleMatch ? titleMatch[1].trim() : '新文档';
}

export default function NewArticleEditor({ categoryPrefix, initialCategory = '', listPath = '/admin/articles' }: {
  categoryPrefix?: string;
  initialCategory?: string;
  listPath?: string;
}) {
  const { message } = AntApp.useApp();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const saving = useRef(false);
  const [saveError, setSaveError] = useState('');
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [content, setContent] = useState(initialContent);
  const [showSettingsDialog, setShowSettingsDialog] = useState(false);
  const { categories, loadingCategories, categoriesError, retryCategories } = useArticleCategoryOptions(showSettingsDialog);
  const categoryOptions = categoryPrefix === undefined ? categories : categories.flatMap((category) => {
    const name = getCollectionCategoryName(category.name, categoryPrefix);
    return name ? [{ ...category, name }] : [];
  });
  const backToList = (category = initialCategory) => {
    router.push(categoryPrefix === undefined || !category ? listPath : `${listPath}?category=${encodeURIComponent(category)}`);
  };
  const [articleSettings, setArticleSettings] = useState({
    title: '',
    categoryId: initialCategory,
    status: ArticleStatus.DRAFT
  });
  const categoryId = categoryOptions.find(({ _id }) => _id === articleSettings.categoryId)?._id ?? '';

  // 打开设置对话框
  const handleSave = useCallback(() => {
    const title = extractTitle(content);
    setArticleSettings(prev => ({ ...prev, title: prev.title || title }));
    setSaveError('');
    setShowSettingsDialog(true);
  }, [content]);

  // 保存文章
  const saveArticle = async () => {
    if (saving.current || !articleSettings.title.trim() || !categoryId || !content.trim()) return;
    saving.current = true;
    setSaveError('');
    try {
      setLoading(true);

      // 1. 上传 Markdown 内容到 OSS
      const markdownBlob = new Blob([content], { type: 'text/markdown' });
      const formData = new FormData();
      formData.append('file', markdownBlob, `${Date.now()}.md`);
      formData.append('type', 'tech'); // 指定文章类型

      const uploadResponse = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      if (!uploadResponse.ok) {
        const error = await uploadResponse.json();
        throw new Error(error.error || '上传文件失败');
      }

      const { url: ossPath } = await uploadResponse.json();

      // 2. 保存文章信息
      const response = await articlesService.createArticle({
        title: articleSettings.title.trim(),
        content,
        ossPath,
        categoryId,
        status: articleSettings.status,
        createdAt: new Date().toISOString(),
      });

      if (!response) throw new Error('保存失败，请重试');
      setShowSettingsDialog(false);
      backToList(categoryId);
      message.success('保存成功');
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : '保存失败，请重试');
    } finally {
      saving.current = false;
      setLoading(false);
    }
  };

  return (
    <div className="flex h-dvh flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-background px-4 py-3 sm:px-6">
        <Title level={4} style={{ margin: 0 }}>新建文章</Title>
        <Space>
          <Button onClick={() => {
            if (content !== initialContent || articleSettings.title) setConfirmDiscard(true);
            else backToList();
          }} disabled={loading}>
            取消
          </Button>
          <Button type="primary" onClick={handleSave} loading={loading} disabled={!content.trim()}>
            保存
          </Button>
        </Space>
      </div>

      {/* 设置对话框 */}
      <Modal
        title="文章设置"
        open={showSettingsDialog}
        onCancel={() => { if (!loading) setShowSettingsDialog(false); }}
        onOk={saveArticle}
        okText={articleSettings.status === ArticleStatus.PUBLISHED ? "确认发布" : "保存草稿"}
        okButtonProps={{ disabled: !articleSettings.title.trim() || !categoryId || !content.trim() }}
        cancelText="继续编辑"
        cancelButtonProps={{ disabled: loading }}
        confirmLoading={loading}
        maskClosable={!loading}
        width={500}
      >
        <div className="space-y-4">
          {saveError && <Alert type="error" showIcon message={saveError} />}
          {categoriesError && <Alert type="error" showIcon message="无法加载文章分类" action={<Button size="small" onClick={retryCategories}>重试</Button>} />}
          <div>
            <label htmlFor="new-article-title">文章标题</label>
            <Input
              id="new-article-title"
              disabled={loading}
              value={articleSettings.title}
              onChange={(e) => setArticleSettings(prev => ({ ...prev, title: e.target.value }))}
              className="mt-1"
            />
          </div>
          <div>
            <Typography.Text>文章分类</Typography.Text>
            <Select
              aria-label="文章分类"
              loading={loadingCategories}
              disabled={loading}
              value={categoryId || undefined}
              onChange={(value) => setArticleSettings(prev => ({ ...prev, categoryId: value }))}
              className="w-full mt-1"
              placeholder="请选择分类"
            >
              {categoryOptions.map(category => (
                <Option key={category._id} value={category._id}>
                  {category.name}
                </Option>
              ))}
            </Select>
          </div>
          <div>
            <Typography.Text>文章状态</Typography.Text>
            <Select
              aria-label="文章状态"
              disabled={loading}
              value={articleSettings.status}
              onChange={(value) => setArticleSettings(prev => ({ ...prev, status: value }))}
              className="w-full mt-1"
            >
              <Option value={ArticleStatus.DRAFT}>草稿</Option>
              <Option value={ArticleStatus.PUBLISHED}>发布</Option>
            </Select>
          </div>
        </div>
      </Modal>

      <Modal
        title="放弃未保存的文章？"
        open={confirmDiscard}
        onCancel={() => setConfirmDiscard(false)}
        onOk={() => backToList()}
        okText="放弃修改"
        okButtonProps={{ danger: true }}
        cancelText="继续编辑"
      >
        本次输入的文章内容和设置会丢失。
      </Modal>

      <div className="min-h-0 flex-1">
        <MarkdownEditor
          initialContent={initialContent}
          onChange={setContent}
        />
      </div>
    </div>
  );
}
