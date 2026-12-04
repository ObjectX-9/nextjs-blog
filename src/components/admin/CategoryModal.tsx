"use client";

import { useState, useEffect } from "react";
import { ArticleCategory } from "@/app/model/article";
import { articlesService } from "@/app/business/articles";
import { getCollectionCategoryName } from "@/app/articles/components/collection-category-name";
import {
  App as AntApp,
  Modal,
  Input,
  InputNumber,
  Checkbox,
  Select,
  Button,
  Space,
  Card,
  Empty,
  Spin,
  Tag,
  Typography,
} from "antd";
import { EditOutlined, DeleteOutlined } from "@ant-design/icons";

const { Text, Paragraph } = Typography;

interface CategoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCategoriesChange: () => void;
  categoryPrefix?: string;
}

export default function CategoryModal({
  isOpen,
  onClose,
  onCategoriesChange,
  categoryPrefix,
}: CategoryModalProps) {
  const { message, modal: adminModal } = AntApp.useApp();
  const [categories, setCategories] = useState<ArticleCategory[]>([]);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [editingCategory, setEditingCategory] =
    useState<ArticleCategory | null>(null);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryDescription, setNewCategoryDescription] = useState("");
  const [newCategoryOrder, setNewCategoryOrder] = useState<number>(0);
  const [newCategoryIsTop, setNewCategoryIsTop] = useState<boolean>(false);
  const [newCategoryStatus, setNewCategoryStatus] = useState<
    "completed" | "in_progress"
  >("in_progress");
  const [newCategoryIsAdminOnly, setNewCategoryIsAdminOnly] = useState<boolean>(false);
  const categoryName = newCategoryName.trim();
  const storedCategoryName = categoryPrefix === undefined || getCollectionCategoryName(categoryName, categoryPrefix)
    ? categoryName
    : `${categoryPrefix.trim()} / ${categoryName}`;

  // 获取分类列表
  const fetchCategories = async () => {
    setFetching(true);
    try {
      const categories = await articlesService.getCategories();
      setCategories((categories || []).filter(({ name }) =>
        categoryPrefix === undefined || getCollectionCategoryName(name, categoryPrefix),
      ));
    } catch (error) {
      message.error((error as Error).message || "获取分类列表失败");
    } finally {
      setFetching(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchCategories();
    }
  }, [isOpen, categoryPrefix]);

  // 添加分类
  const handleAddCategory = async () => {
    if (!newCategoryName.trim()) {
      message.error("分类名称不能为空");
      return;
    }

    setLoading(true);
    try {
      await articlesService.createCategory({
        name: storedCategoryName,
        description: newCategoryDescription.trim() || undefined,
        order: newCategoryOrder,
        isTop: newCategoryIsTop,
        status: newCategoryStatus,
        isAdminOnly: newCategoryIsAdminOnly,
      });

      message.success("添加分类成功");
      setNewCategoryName("");
      setNewCategoryDescription("");
      setNewCategoryOrder(0);
      setNewCategoryIsTop(false);
      setNewCategoryStatus("in_progress");
      setNewCategoryIsAdminOnly(false);
      fetchCategories();
      onCategoriesChange();
    } catch (error) {
      message.error((error as Error).message || "添加分类失败");
    } finally {
      setLoading(false);
    }
  };

  // 更新分类
  const handleUpdateCategory = async () => {
    if (!editingCategory || !newCategoryName.trim()) {
      message.error("分类名称不能为空");
      return;
    }

    setLoading(true);
    try {
      const previousName = categoryPrefix === undefined
        ? editingCategory.name
        : getCollectionCategoryName(editingCategory.name, categoryPrefix);
      await articlesService.updateCategory(editingCategory._id!.toString(), {
        name: categoryName === previousName ? editingCategory.name : storedCategoryName,
        description: newCategoryDescription.trim() || undefined,
        order: newCategoryOrder,
        isTop: newCategoryIsTop,
        status: newCategoryStatus,
        isAdminOnly: newCategoryIsAdminOnly,
      });

      message.success("更新分类成功");
      setEditingCategory(null);
      setNewCategoryName("");
      setNewCategoryDescription("");
      setNewCategoryOrder(0);
      setNewCategoryIsTop(false);
      setNewCategoryStatus("in_progress");
      setNewCategoryIsAdminOnly(false);
      fetchCategories();
      onCategoriesChange();
    } catch (error) {
      message.error((error as Error).message || "更新分类失败");
    } finally {
      setLoading(false);
    }
  };

  // 删除分类
  const handleDeleteCategory = async (id: string) => {
    adminModal.confirm({
      title: "删除这个分类？",
      content: "分类中仍有文章时无法删除。",
      okText: "删除分类",
      okButtonProps: { danger: true },
      cancelText: "取消",
      onOk: async () => {
        setLoading(true);
        try {
          await articlesService.deleteCategory(id);
          message.success("删除分类成功");
          fetchCategories();
          onCategoriesChange();
        } catch (error) {
          message.error((error as Error).message || "删除分类失败");
        } finally {
          setLoading(false);
        }
      },
    });
  };

  // 开始编辑分类
  const startEditing = (category: ArticleCategory) => {
    setEditingCategory(category);
    setNewCategoryName(categoryPrefix === undefined ? category.name : getCollectionCategoryName(category.name, categoryPrefix) ?? category.name);
    setNewCategoryDescription(category.description || "");
    setNewCategoryOrder(category.order || 0);
    setNewCategoryIsTop(category.isTop || false);
    setNewCategoryStatus(category.status || "in_progress");
    setNewCategoryIsAdminOnly(category.isAdminOnly || false);
  };

  // 取消编辑
  const cancelEditing = () => {
    setEditingCategory(null);
    setNewCategoryName("");
    setNewCategoryDescription("");
    setNewCategoryOrder(0);
    setNewCategoryIsTop(false);
    setNewCategoryStatus("in_progress");
    setNewCategoryIsAdminOnly(false);
  };

  return (
    <Modal
      title="管理分类"
      open={isOpen}
      onCancel={() => { if (!loading) onClose(); }}
      width={800}
      className="category-modal"
      footer={[
        <Button key="close" onClick={onClose} disabled={loading}>
          关闭
        </Button>,
      ]}
    >
      {/* 添加/编辑表单 */}
      <div className="mb-5 space-y-4 rounded-lg border border-zinc-200 bg-zinc-50 p-4">
        <h3 className="font-semibold">{editingCategory ? `编辑分类：${editingCategory.name}` : "添加分类"}</h3>
        <div className="grid gap-4">
          <Input
            aria-label="分类名称"
            placeholder="分类名称"
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
            disabled={loading}
          />
          <Input.TextArea
            aria-label="分类描述"
            placeholder="分类描述（可选）"
            value={newCategoryDescription}
            onChange={(e) => setNewCategoryDescription(e.target.value)}
            disabled={loading}
            rows={2}
          />
          <Space wrap size={[12, 8]} className="flex items-center">
            <InputNumber
              aria-label="分类排序"
              placeholder="排序"
              value={newCategoryOrder}
              onChange={(value) => setNewCategoryOrder(value || 0)}
              disabled={loading}
              style={{ width: "120px" }}
            />
            <Checkbox
              checked={newCategoryIsTop}
              onChange={(e) => setNewCategoryIsTop(e.target.checked)}
              disabled={loading}
            >
              <span className="text-gray-700">置顶</span>
            </Checkbox>
            <Checkbox
              checked={newCategoryIsAdminOnly}
              onChange={(e) => setNewCategoryIsAdminOnly(e.target.checked)}
              disabled={loading}
            >
              <span className="text-gray-700">管理员专属</span>
            </Checkbox>
            <Select
              aria-label="分类状态"
              value={newCategoryStatus}
              onChange={(value) => setNewCategoryStatus(value)}
              disabled={loading}
              style={{ width: "120px" }}
            >
              <Select.Option value="in_progress">进行中</Select.Option>
              <Select.Option value="completed">已完成</Select.Option>
            </Select>
          </Space>
        </div>
        <div className="flex justify-end space-x-2 pt-2">
          <Button
            type="primary"
            onClick={editingCategory ? handleUpdateCategory : handleAddCategory}
            loading={loading}
            disabled={!newCategoryName.trim()}
          >
            {editingCategory ? "更新分类" : "添加分类"}
          </Button>
          {editingCategory && (
            <Button onClick={cancelEditing} disabled={loading}>
              取消编辑
            </Button>
          )}
        </div>
      </div>

      {/* 分类列表 */}
      <div className="max-h-[38dvh] space-y-2 overflow-y-auto pr-1">
        {fetching && <div className="p-4 text-center"><Spin /></div>}
        {!fetching && categories.length === 0 && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无分类" />}
        {categories?.map((category) => (
          <Card
            key={category._id?.toString()}
            size="small"
            className="border border-zinc-200"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-2">
                <Space wrap align="center" size={4}>
                  <Text strong className="text-gray-800">
                    {category.name}
                  </Text>
                  {category.isTop && (
                    <Tag color="orange" className="rounded-full px-2 py-0">
                      置顶
                    </Tag>
                  )}
                  {category.isAdminOnly && (
                    <Tag color="red" className="rounded-full px-2 py-0">
                      管理员专属
                    </Tag>
                  )}
                </Space>
                {category.description && (
                  <Paragraph
                    type="secondary"
                    style={{ marginBottom: 4 }}
                    className="text-sm"
                  >
                    {category.description}
                  </Paragraph>
                )}
                <div className="flex flex-col space-y-1">
                  <Text type="secondary" className="text-xs">
                    排序: {category.order}
                  </Text>
                  <Text type="secondary" className="text-xs">
                    状态:{" "}
                    {category.status === "completed" ? "已完成" : "进行中"}
                  </Text>
                </div>
              </div>
              <Space size={4}>
                <Button
                  icon={<EditOutlined />}
                  size="small"
                  onClick={() => startEditing(category)}
                  disabled={loading}
                >
                  编辑
                </Button>
                <Button
                  icon={<DeleteOutlined />}
                  size="small"
                  danger
                  onClick={() => handleDeleteCategory(category._id!.toString())}
                  disabled={loading}
                >
                  删除
                </Button>
              </Space>
            </div>
          </Card>
        ))}
      </div>
    </Modal>
  );
}
