'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { IExternalArticle, IExternalArticleCategory } from '@/app/model/external-article';
import { externalArticlesService } from '@/app/business/external-articles';
import { externalArticleCategoriesService } from '@/app/business/external-article-categories';
import { App as AntApp, Alert, Empty, Table, Button, Modal, Form, Input, Select, Space, Popconfirm, ColorPicker } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, LinkOutlined, FolderOutlined } from '@ant-design/icons';

const { Option } = Select;

export default function ExternalArticlesAdminPage() {
  const { message } = AntApp.useApp();
  const [articles, setArticles] = useState<IExternalArticle[]>([]);
  const [categories, setCategories] = useState<IExternalArticleCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const savingRef = useRef(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [total, setTotal] = useState(0);
  const [listRevision, setListRevision] = useState(0);
  const [modalVisible, setModalVisible] = useState(false);
  const [categoryModalVisible, setCategoryModalVisible] = useState(false);
  const [editingArticle, setEditingArticle] = useState<IExternalArticle | null>(null);
  const [editingCategory, setEditingCategory] = useState<IExternalArticleCategory | null>(null);
  const [form] = Form.useForm();
  const [categoryForm] = Form.useForm();

  // 获取分类列表
  const fetchCategories = useCallback(async () => {
    try {
      const data = await externalArticleCategoriesService.getCategories();
      setCategories(data);
    } catch (error) {
      message.error('获取分类失败: ' + error);
    }
  }, []);

  // 获取外部文章列表
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setListError(false);
    externalArticlesService.getExternalArticles({ page, limit: pageSize }, controller.signal)
      .then(({ items, pagination }) => {
        if (controller.signal.aborted) return;
        const lastPage = Math.max(1, Math.ceil(pagination.total / pageSize));
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }
        setArticles(items);
        setTotal(pagination.total);
      })
      .catch(() => {
        if (!controller.signal.aborted) setListError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [page, pageSize, listRevision]);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  // 打开新增/编辑弹窗
  const openModal = (article?: IExternalArticle) => {
    setSaveError('');
    setEditingArticle(article || null);
    setModalVisible(true);
    if (article) {
      form.setFieldsValue(article);
    } else {
      form.resetFields();
    }
  };

  // 关闭弹窗
  const closeModal = () => {
    setModalVisible(false);
    setEditingArticle(null);
    form.resetFields();
  };

  // 打开分类弹窗
  const openCategoryModal = (category?: IExternalArticleCategory) => {
    setSaveError('');
    setEditingCategory(category || null);
    setCategoryModalVisible(true);
    if (category) {
      categoryForm.setFieldsValue(category);
    } else {
      categoryForm.resetFields();
    }
  };

  // 关闭分类弹窗
  const closeCategoryModal = () => {
    setCategoryModalVisible(false);
    setEditingCategory(null);
    categoryForm.resetFields();
  };

  // 保存外部文章
  const handleSave = async (values: any) => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setSaveError('');
    try {
      if (editingArticle) {
        const id = editingArticle._id!;
        const updated = await externalArticlesService.updateExternalArticle(id, values);
        setArticles(current => current.map(article => article._id === id ? { ...article, ...updated } : article));
        message.success('更新成功');
      } else {
        await externalArticlesService.createExternalArticle(values);
        message.success('创建成功');
        setPage(1);
        setListRevision(revision => revision + 1);
      }
      closeModal();
    } catch {
      setSaveError('保存失败，请重试。');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  // 删除外部文章
  const handleDelete = async (id: string) => {
    try {
      await externalArticlesService.deleteExternalArticle(id);
      message.success('删除成功');
      setListRevision(revision => revision + 1);
    } catch (error) {
      message.error('删除失败: ' + error);
    }
  };

  // 保存分类
  const handleSaveCategory = async (values: any) => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setSaveError('');
    try {
      if (editingCategory) {
        await externalArticleCategoriesService.updateCategory(editingCategory._id!, values);
        message.success('更新成功');
      } else {
        await externalArticleCategoriesService.createCategory(values);
        message.success('创建成功');
      }
      closeCategoryModal();
      fetchCategories();
    } catch {
      setSaveError('保存失败，请重试。');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  // 删除分类
  const handleDeleteCategory = async (id: string) => {
    try {
      await externalArticleCategoriesService.deleteCategory(id);
      message.success('删除成功');
      fetchCategories();
    } catch (error) {
      message.error('删除失败: ' + error);
    }
  };

  const categoryNames = useMemo(() => new Map(categories.map(category => [category._id, category.name])), [categories]);

  const columns = [
    {
      title: '标题',
      dataIndex: 'title',
      key: 'title',
      width: 200,
      render: (text: string, record: IExternalArticle) => (
        <a 
          href={record.url} 
          target="_blank" 
          rel="noopener noreferrer"
          title={text}
          className="admin-text-link flex items-center"
        >
          <LinkOutlined className="mr-2 flex-shrink-0" />
          <span className="truncate">
            {text.length > 20 ? text.substring(0, 20) + '...' : text}
          </span>
        </a>
      ),
    },
    {
      title: '分类',
      dataIndex: 'categoryId',
      key: 'categoryId',
      render: (categoryId: string) => categoryNames.get(categoryId) || '未知分类',
    },
    {
      title: '收录时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (date: string) => new Date(date).toLocaleDateString(),
    },
    {
      title: '操作',
      key: 'actions',
      render: (_: any, record: IExternalArticle) => (
        <Space>
          <Button
            type="link"
            icon={<EditOutlined />}
            disabled={loading}
            onClick={() => openModal(record)}
          >
            编辑
          </Button>
          <Popconfirm
            title="确定要删除这篇外部文章吗？"
            onConfirm={() => handleDelete(record._id!)}
            okText="确定"
            cancelText="取消"
          >
            <Button type="link" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div className="min-w-0">
      <div className="admin-page-heading">
        <h1>外部文章管理</h1>
        <Space wrap>
          <Button
            icon={<FolderOutlined />}
            onClick={() => openCategoryModal()}
          >
            管理分类
          </Button>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => openModal()}
          >
            收录外部文章
          </Button>
        </Space>
      </div>

      {listError && <Alert className="mb-4" type="error" showIcon message="无法加载收录文章" action={<Button onClick={() => setListRevision(revision => revision + 1)}>重试</Button>} />}
      <div className="admin-settings-panel admin-table-card">
        <Table
          locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={listError ? "列表暂不可用" : "暂无收录文章"} /> }}
          columns={columns}
          dataSource={articles}
          rowKey="_id"
          loading={loading}
          pagination={{
            current: page,
            pageSize,
            total,
            onChange: (nextPage, nextSize) => {
              setPage(nextSize === pageSize ? nextPage : 1);
              setPageSize(nextSize);
            },
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `共 ${total} 条记录`,
          }}
        />
      </div>

      <Modal
        title={editingArticle ? '编辑外部文章' : '收录外部文章'}
        open={modalVisible}
        onCancel={() => { if (!saving) closeModal(); }}
        footer={null}
        width={600}
        maskClosable={!saving}
        closable={!saving}
        keyboard={!saving}
      >
        <Form
          form={form}
          layout="vertical"
          disabled={saving}
          onFinish={handleSave}
        >
          {saveError && <Alert className="mb-4" type="error" showIcon message={saveError} />}
          <Form.Item
            name="title"
            label="文章标题"
            rules={[{ required: true, message: '请输入文章标题' }]}
          >
            <Input placeholder="请输入文章标题" />
          </Form.Item>

          <Form.Item
            name="url"
            label="文章链接"
            rules={[
              { required: true, message: '请输入文章链接' },
              { type: 'url', message: '请输入有效的URL' }
            ]}
          >
            <Input placeholder="https://example.com/article" />
          </Form.Item>

          <Form.Item
            name="categoryId"
            label="分类"
            rules={[{ required: true, message: '请选择分类' }]}
          >
            <Select placeholder="请选择分类">
              {categories.map(category => (
                <Option key={category._id} value={category._id}>
                  {category.name}
                </Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item className="mb-0 text-right">
            <Space>
              <Button onClick={closeModal}>
                取消
              </Button>
              <Button type="primary" htmlType="submit" loading={saving}>
                {editingArticle ? '更新' : '收录'}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* 分类管理弹窗 */}
      <Modal
        title={editingCategory ? '编辑分类' : '新建分类'}
        open={categoryModalVisible}
        onCancel={() => { if (!saving) closeCategoryModal(); }}
        footer={null}
        width={600}
        maskClosable={!saving}
        closable={!saving}
        keyboard={!saving}
      >
        <Form
          form={categoryForm}
          layout="vertical"
          disabled={saving}
          onFinish={handleSaveCategory}
        >
          {saveError && <Alert className="mb-4" type="error" showIcon message={saveError} />}
          <Form.Item
            name="name"
            label="分类名称"
            rules={[{ required: true, message: '请输入分类名称' }]}
          >
            <Input placeholder="请输入分类名称" />
          </Form.Item>

          <Form.Item
            name="description"
            label="分类描述"
          >
            <Input.TextArea placeholder="请输入分类描述（可选）" rows={3} />
          </Form.Item>

          <Form.Item
            name="color"
            label="分类颜色"
            initialValue="#3B82F6"
          >
            <Input placeholder="#3B82F6" />
          </Form.Item>

          <Form.Item className="mb-0 text-right">
            <Space>
              <Button onClick={closeCategoryModal}>
                取消
              </Button>
              <Button type="primary" htmlType="submit" loading={saving}>
                {editingCategory ? '更新' : '创建'}
              </Button>
            </Space>
          </Form.Item>
        </Form>

        {/* 现有分类列表 */}
        <div className="mt-6 pt-6 border-t">
          <h3 className="text-lg font-medium mb-4">现有分类</h3>
          <div className="space-y-2">
            {categories.map((category) => (
              <div
                key={category._id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3"
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-4 h-4 rounded"
                    style={{ backgroundColor: category.color || '#3B82F6' }}
                  />
                  <div>
                    <div className="font-medium">{category.name}</div>
                    {category.description && (
                      <div className="text-sm text-gray-500">{category.description}</div>
                    )}
                  </div>
                </div>
                <Space>
                  <Button
                    type="link"
                    size="small"
                    icon={<EditOutlined />}
                    onClick={() => openCategoryModal(category)}
                  >
                    编辑
                  </Button>
                  <Popconfirm
                    title="确定要删除这个分类吗？"
                    onConfirm={() => handleDeleteCategory(category._id!)}
                    okText="确定"
                    cancelText="取消"
                  >
                    <Button
                      type="link"
                      size="small"
                      danger
                      icon={<DeleteOutlined />}
                    >
                      删除
                    </Button>
                  </Popconfirm>
                </Space>
              </div>
            ))}
          </div>
        </div>
      </Modal>
    </div>
  );
}
