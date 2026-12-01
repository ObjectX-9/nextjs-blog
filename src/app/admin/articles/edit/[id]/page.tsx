'use client';

import { useState, useEffect, useContext } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArticleStatus, type ArticleEditorMetadata, type ArticleCategoryOption } from '@/app/model/article';
import { App as AntApp, Input, Button, Select, InputNumber, Space, Tag, Typography, Form, Spin } from 'antd';
import { PlusOutlined, EditOutlined } from '@ant-design/icons';
import { articlesService } from '@/app/business/articles';
import { preloadAdminMarkdownEditor } from '@/app/admin/components/AdminMarkdownEditor';
import { OpenArticleContentContext } from './article-edit-context';
import { preloadArticleContent } from './article-content-preload';

const { TextArea } = Input;
const { Title, Text } = Typography;

const EditArticlePage = ({ params }: { params: { id: string } }) => {
  const { message } = AntApp.useApp();
  const router = useRouter();
  const openContent = useContext(OpenArticleContentContext);
  const [article, setArticle] = useState<ArticleEditorMetadata>({
    title: '',
    contentPreview: '',
    status: ArticleStatus.DRAFT,
  });
  const [categories, setCategories] = useState<ArticleCategoryOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [tags, setTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError(false);
    const { signal } = controller;
    const loadEditor = async () => {
      if (signal.aborted) return;
      try {
        const [metadata, categoryOptions] = await Promise.all([
          articlesService.getEditorMetadata(params.id, signal),
          articlesService.getCategoryOptions(signal),
        ]);
        if (signal.aborted) return;
        setArticle(metadata);
        setTags(metadata.tags ?? []);
        setCategories(categoryOptions);
      } catch {
        if (!signal.aborted) setLoadError(true);
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    };
    queueMicrotask(() => void loadEditor());
    return () => controller.abort();
  }, [params.id]);

  // 保存文章
  const handleSave = async (status?: ArticleStatus) => {
    if (saving || !article.title.trim()) return;
    try {
      setSaving(true);
      const { title, order, categoryId, summary, coverImage } = article;
      await articlesService.updateEditorMetadata(params.id, {
        title, order, categoryId, summary, coverImage, tags,
        status: status ?? article.status,
      });

      if (status) {
        setArticle(current => ({ ...current, status }));
      }
      message.success('保存成功');
      if (status === ArticleStatus.PUBLISHED) router.push('/admin/articles');
    } catch (error) {
      message.error('保存失败');
    } finally {
      setSaving(false);
    }
  };

  // 添加标签
  const handleAddTag = () => {
    if (newTag && !tags.includes(newTag)) {
      setTags([...tags, newTag]);
      setNewTag('');
    }
  };

  // 删除标签
  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter(tag => tag !== tagToRemove));
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <Spin size="large" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-6xl space-y-3 p-6">
        <p role="alert">无法加载这篇文章，请返回列表后重试。</p>
        <Link href="/admin/articles" className="admin-text-link">返回文章管理</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-6">
      <Link href="/admin/articles" className="mb-4 inline-block text-sm text-muted-foreground hover:text-foreground">返回文章管理</Link>
      <div className="admin-page-heading">
        <Title level={2} style={{ margin: 0 }}>编辑文章</Title>
        <Space wrap>
          <Button
            onClick={() => handleSave()}
            loading={saving}
            disabled={!article.title.trim()}
            type={article.status === ArticleStatus.PUBLISHED ? "primary" : "default"}
          >
            {article.status === ArticleStatus.PUBLISHED ? "保存修改" : "保存草稿"}
          </Button>
          {article.status !== ArticleStatus.PUBLISHED && (
            <Button
              onClick={() => handleSave(ArticleStatus.PUBLISHED)}
              loading={saving}
              disabled={!article.title.trim()}
              type="primary"
            >
              发布文章
            </Button>
          )}
        </Space>
      </div>

      <Form layout="vertical" className="admin-settings-panel space-y-4" disabled={saving}>
        {/* 基本信息 */}
        <div className="grid gap-x-4 sm:grid-cols-3">
          <div className="min-w-0 sm:col-span-2">
            <Form.Item label="文章标题" required>
              <Input
                value={article.title}
                onChange={e => setArticle({ ...article, title: e.target.value })}
                placeholder="请输入文章标题"
              />
            </Form.Item>
          </div>
          <div>
            <Form.Item label="排序">
              <InputNumber
                className="w-full"
                value={article.order}
                onChange={value => setArticle({ ...article, order: value || undefined })}
                placeholder="数字越小越靠前"
              />
            </Form.Item>
          </div>
          <div className="min-w-0 sm:col-span-2">
            <Form.Item label="文章分类">
              <Select
                value={article.categoryId || undefined}
                onChange={value => {
                  console.log('选择的分类ID:', value);
                  setArticle({ ...article, categoryId: value });
                }}
                placeholder="请选择分类"
                loading={loading}
                style={{ width: '100%' }}
              >
                {categories && categories.length > 0 ? (
                  categories.map(category => (
                    <Select.Option
                      key={category._id}
                      value={category._id}
                    >
                      <div className="flex items-center justify-between">
                        <span>{category.name}</span>
                        {category.isAdminOnly && (
                          <span className="text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded-full">
                            管理员可见
                          </span>
                        )}
                      </div>
                    </Select.Option>
                  ))
                ) : (
                  <Select.Option value="" disabled>
                    暂无分类
                  </Select.Option>
                )}
              </Select>
            </Form.Item>
          </div>
          <div>
            <Form.Item label="发布状态">
              <Select
                value={article.status}
                onChange={value => setArticle({ ...article, status: value })}
                style={{ width: '100%' }}
              >
                <Select.Option value={ArticleStatus.DRAFT}>
                  <div className="flex items-center space-x-2">
                    <div className="w-2 h-2 bg-orange-400 rounded-full"></div>
                    <span>草稿</span>
                  </div>
                </Select.Option>
                <Select.Option value={ArticleStatus.PUBLISHED}>
                  <div className="flex items-center space-x-2">
                    <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                    <span>已发布</span>
                  </div>
                </Select.Option>
              </Select>
            </Form.Item>
          </div>
        </div>

        {/* 标签管理 */}
        <Form.Item label="文章标签">
          <Space direction="vertical" className="w-full">
            <div className="flex flex-wrap gap-2">
              {tags.map(tag => (
                <Tag
                  key={tag}
                  closable
                  onClose={() => handleRemoveTag(tag)}
                >
                  {tag}
                </Tag>
              ))}
            </div>
            <Space.Compact className="w-full">
              <Input
                value={newTag}
                onChange={e => setNewTag(e.target.value)}
                onPressEnter={handleAddTag}
                placeholder="输入标签名称并按回车添加"
              />
              <Button icon={<PlusOutlined />} onClick={handleAddTag}>
                添加标签
              </Button>
            </Space.Compact>
          </Space>
        </Form.Item>

        {/* 文章摘要 */}
        <Form.Item label="文章摘要">
          <TextArea
            value={article.summary || ''}
            onChange={e => setArticle({ ...article, summary: e.target.value })}
            rows={3}
            placeholder="请输入文章摘要"
          />
        </Form.Item>

        {/* 封面图片 */}
        <Form.Item label="封面图片">
          <Input
            value={article.coverImage || ''}
            onChange={e => setArticle({ ...article, coverImage: e.target.value })}
            placeholder="请输入封面图片URL"
          />
        </Form.Item>

        {/* 文章内容编辑按钮 */}
        <Form.Item
          label={
            <div className="flex justify-between items-center w-full">
              <span>文章内容</span>
              <Link
                href={`/admin/articles/edit/${params.id}/content`}
                className="text-blue-500 hover:text-blue-600"
                onPointerEnter={preloadAdminMarkdownEditor}
                onFocus={preloadAdminMarkdownEditor}
                onClick={(event) => {
                  if (!openContent || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                  event.preventDefault();
                  preloadAdminMarkdownEditor();
                  preloadArticleContent(params.id);
                  openContent();
                }}
              >
                <Space>
                  <EditOutlined />
                  编辑内容
                </Space>
              </Link>
            </div>
          }
        >
          <div className="p-4 bg-gray-50 rounded-lg">
            {article.contentPreview ? (
              <div className="prose max-w-none">
                <Text className="line-clamp-3 text-gray-600">
                  {article.contentPreview}
                </Text>
              </div>
            ) : (
              <Text type="secondary">暂无内容</Text>
            )}
          </div>
        </Form.Item>
      </Form>
    </div>
  );
};

export default EditArticlePage;
