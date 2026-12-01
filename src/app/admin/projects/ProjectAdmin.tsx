"use client";

import Link from "next/link";
import AdminCardCover from "@/app/admin/components/AdminCardCover";
import { useEffect, useMemo, useState } from "react";
import type { Project } from "@/app/model/project";
import { findFeaturedProduct, invalidateProjectOverview, PRODUCTS_CATEGORY_NAME, type ProjectOverview, type PublicProjectCategory } from "@/app/projects/public-data";
import {
  Alert,
  Button,
  Empty,
  Skeleton,
  message,
  Input,
  Modal,
  Card,
  Space,
  Tag,
  Select,
  Typography,
  Popconfirm,
  Form,
} from "antd";
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  GithubOutlined,
  LinkOutlined,
} from "@ant-design/icons";

const { TextArea } = Input;
const { Title, Text, Paragraph } = Typography;

interface EditProjectForm extends Omit<Project, "categoryId"> {
  categoryId?: string;
  _id?: string;
}

type CategoryDraft = Pick<PublicProjectCategory, "name" | "description">;

type ProductShowcase = {
  matchTitle: string;
  title: string;
  description: string;
  imageUrl?: string;
};

export default function ProjectAdmin({ productsOnly = false, productShowcase }: { productsOnly?: boolean; productShowcase?: ProductShowcase }) {
  const [overview, setOverview] = useState<ProjectOverview | null>(null);
  const [listRevision, setListRevision] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [projectError, setProjectError] = useState("");
  const [messageApi, messageContext] = message.useMessage();
  const [savingProject, setSavingProject] = useState(false);
  const [savingCategory, setSavingCategory] = useState(false);
  const [editingProject, setEditingProject] = useState<EditProjectForm | null>(
    null
  );
  const [newCategory, setNewCategory] = useState({ name: "", description: "" });
  const [editingCategory, setEditingCategory] = useState<{
    _id: string;
    data: CategoryDraft;
  } | null>(null);
  const [tagInput, setTagInput] = useState("");
  const itemName = productsOnly ? "产品" : "项目";
  const visibleCategories = overview?.categories ?? [];
  const featuredProduct = productShowcase
    ? findFeaturedProduct(overview?.projects ?? [], productShowcase.matchTitle, productShowcase.title)
    : undefined;
  const reload = () => setListRevision(revision => revision + 1);

  useEffect(() => {
    const controller = new AbortController();
    const scope = productsOnly ? "products" : "projects";
    setLoadError(false);

    fetch(`/api/projects?view=overview&scope=${scope}`, { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error("加载项目失败");
        return await response.json() as ProjectOverview;
      })
      .then(data => {
        if (controller.signal.aborted) return;
        setOverview(data);
        setLoaded(true);
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadError(true);
      });

    return () => controller.abort();
  }, [listRevision, productsOnly]);

  const handleSaveProject = async (project: EditProjectForm) => {
    if (savingProject) return;
    if (!project.title.trim() || !project.description.trim()) {
      setProjectError(`请输入${itemName}名称和简介。`);
      return;
    }
    setProjectError("");
    setSavingProject(true);
    try {
      const method = project._id ? "PUT" : "POST";
      const response = await fetch("/api/projects", {
        method,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(project),
      });

      if (!response.ok) {
        throw new Error("Failed to save project");
      }

      invalidateProjectOverview();
      setEditingProject(null);
      reload();
    } catch (error) {
      console.error("Error saving project:", error);
      setProjectError("保存失败，请重试。");
    } finally {
      setSavingProject(false);
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    try {
      const response = await fetch(`/api/projects?id=${projectId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Failed to delete project");
      }

      invalidateProjectOverview();
      reload();
    } catch (error) {
      console.error("Error deleting project:", error);
      messageApi.error("删除失败，请重试");
    }
  };

  const handleAddCategory = async () => {
    const category = productsOnly
      ? { name: PRODUCTS_CATEGORY_NAME, description: "独立开发的应用和工具" }
      : newCategory;
    if (!savingCategory && category.name && category.description) {
      setSavingCategory(true);
      try {
        const response = await fetch("/api/projects/categories", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(category),
        });

        if (!response.ok) {
          throw new Error("Failed to add category");
        }

        invalidateProjectOverview();
        reload();
        setNewCategory({ name: "", description: "" });
      } catch (error) {
        console.error("Error adding category:", error);
        messageApi.error("添加分类失败，请重试");
      } finally {
        setSavingCategory(false);
      }
    }
  };

  const handleDeleteCategory = async (categoryId: string) => {
    try {
      const response = await fetch(
        `/api/projects/categories?id=${categoryId}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        throw new Error("Failed to delete category");
      }

      invalidateProjectOverview();
      reload();
    } catch (error) {
      console.error("Error deleting category:", error);
      messageApi.error("删除失败，请重试");
    }
  };

  const handleSaveCategory = async (
    categoryId: string,
    updatedCategory: CategoryDraft
  ) => {
    try {
      const response = await fetch("/api/projects/categories", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ _id: categoryId, ...updatedCategory }),
      });

      if (!response.ok) {
        throw new Error("Failed to update category");
      }

      invalidateProjectOverview();
      reload();
      setEditingCategory(null);
    } catch (error) {
      console.error("Error updating category:", error);
      messageApi.error("更新失败，请重试");
    }
  };

  // Group projects by category
  const projectsByCategory = useMemo(() => {
    const groups = new Map<string, ProjectOverview["projects"]>();
    for (const project of overview?.projects ?? []) {
      const categoryId = project.categoryId;
      const group = groups.get(categoryId);
      if (group) group.push(project);
      else groups.set(categoryId, [project]);
    }
    return groups;
  }, [overview]);

  return (
    <div className="flex min-w-0 flex-col">
      {messageContext}
      <div className="admin-page-heading">
        <Title level={2} className="!mb-0">
          {productsOnly ? "自研产品管理" : "项目管理"}
        </Title>
      </div>

      {productShowcase && !featuredProduct && (
        <Card
          className="mb-6 overflow-hidden"
          cover={<AdminCardCover src={productShowcase.imageUrl} variant="wide" fit="contain" />}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <Title level={4} className="!mb-1">{productShowcase.title}</Title>
              <Paragraph type="secondary" className="!mb-0">{productShowcase.description}</Paragraph>
            </div>
            <Link href="/admin/products/fitness-cat" className="admin-text-link">编辑展示</Link>
          </div>
        </Card>
      )}

      {loadError && <Alert type="error" showIcon message={`无法加载${itemName}`} action={<Button onClick={reload}>重试</Button>} />}
      {!loaded && !loadError && <div className="admin-settings-panel"><Skeleton active /></div>}

      {/* Add New Category Section */}
      {loaded && !productsOnly && <Card className="mb-6">
        <Title level={4} className="mb-4">
          添加新分类
        </Title>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            placeholder="分类名称"
            value={newCategory.name}
            onChange={(e) =>
              setNewCategory({ ...newCategory, name: e.target.value })
            }
          />
          <Input
            placeholder="分类描述"
            value={newCategory.description}
            onChange={(e) =>
              setNewCategory({ ...newCategory, description: e.target.value })
            }
          />
          <Button type="primary" icon={<PlusOutlined />} onClick={handleAddCategory} loading={savingCategory} disabled={!newCategory.name.trim() || !newCategory.description.trim()}>
            添加分类
          </Button>
        </div>
      </Card>}
      {productsOnly && loaded && visibleCategories.length === 0 && (
        <Card>
          <Button type="primary" icon={<PlusOutlined />} onClick={handleAddCategory} loading={savingCategory}>
            创建自研产品分类
          </Button>
        </Card>
      )}

      {/* Project Categories */}
      <div className="flex-1 space-y-6">
        {loaded && !productsOnly && !visibleCategories.length && <Empty description="暂无项目分类" image={Empty.PRESENTED_IMAGE_SIMPLE} />}
        {loaded && visibleCategories.map((category) => {
          const categoryProjects = projectsByCategory.get(category._id!) ?? [];
          return (
            <Card key={category._id}>
              <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-2 md:gap-4 mb-6 pb-4 border-b">
                <div>
                  <Title level={4} className="!mb-1">
                    {category.name}
                  </Title>
                  <Text type="secondary">{category.description}</Text>
                </div>
                {!productsOnly && <Space>
                  <Button
                    type="primary"
                    ghost
                    onClick={() =>
                      setEditingCategory({
                        _id: category._id!,
                        data: {
                          name: category.name,
                          description: category.description,
                        },
                      })
                    }
                  >
                    编辑分类
                  </Button>
                  <Popconfirm
                    title="确定要删除这个分类吗？"
                    description="该分类下的所有项目都会被删除。"
                    onConfirm={() => handleDeleteCategory(category._id!)}
                    okText="确定"
                    cancelText="取消"
                  >
                    <Button danger ghost>
                      删除分类
                    </Button>
                  </Popconfirm>
                </Space>}
              </div>
              <div className="grid gap-4">
                {categoryProjects.map((project) => {
                  const isFeatured = project._id === featuredProduct?._id;
                  const cover = project.imageUrl || (isFeatured ? productShowcase?.imageUrl : undefined);
                  return (
                    <Card
                      key={project._id}
                      size="small"
                      className="overflow-hidden"
                      cover={cover ? <AdminCardCover src={cover} variant="wide" fit="contain" /> : undefined}
                    >
                      <div className="flex flex-col md:flex-row md:justify-between md:items-start gap-4">
                        <div className="flex-1">
                          <Title level={5} className="!mb-2">
                            {project.title}
                          </Title>
                          <Paragraph type="secondary" className="!mb-3">
                            {project.description}
                          </Paragraph>
                          <Space size={[0, 8]} wrap className="mb-3">
                            {project.tags.map((tag, index) => (
                              <Tag key={index} className="rounded-full px-3 py-1">
                                {tag}
                              </Tag>
                            ))}
                          </Space>
                          <Space className="text-sm" size="middle">
                            <Tag
                              className="rounded-full"
                              color={
                                project.status === "completed"
                                  ? "success"
                                  : project.status === "in-progress"
                                  ? "processing"
                                  : "default"
                              }
                            >
                              {project.status === "completed"
                                ? "已完成"
                                : project.status === "in-progress"
                                ? "进行中"
                                : "计划中"}
                            </Tag>
                            {project.github && (
                              <Button
                                type="link"
                                href={project.github}
                                target="_blank"
                                icon={<GithubOutlined />}
                                size="small"
                                className="!px-0"
                              >
                                GitHub
                              </Button>
                            )}
                            {project.url && (
                              <Button
                                type="link"
                                href={project.url}
                                target="_blank"
                                icon={<LinkOutlined />}
                                size="small"
                                className="!px-0"
                              >
                                {productsOnly ? "体验链接" : "项目链接"}
                              </Button>
                            )}
                          </Space>
                        </div>
                        <Space wrap>
                          {isFeatured && <Link href="/admin/products/fitness-cat" className="admin-text-link">编辑展示</Link>}
                          <Button
                            onClick={() => {
                              setProjectError("");
                              setEditingProject({
                                ...project,
                                categoryId: category._id,
                              });
                            }}
                            icon={<EditOutlined />}
                          >
                            编辑
                          </Button>
                          <Popconfirm
                            title={`确定要删除这个${itemName}吗？`}
                            onConfirm={() => handleDeleteProject(project._id)}
                            okText="确定"
                            cancelText="取消"
                          >
                            <Button danger ghost icon={<DeleteOutlined />}>
                              删除
                            </Button>
                          </Popconfirm>
                        </Space>
                      </div>
                    </Card>
                  );
                })}
                <Button
                  block
                  type="dashed"
                  icon={<PlusOutlined />}
                  onClick={() => {
                    setProjectError("");
                    setEditingProject({
                      title: "",
                      description: "",
                      tags: [],
                      status: "planned",
                      categoryId: category._id,
                    });
                  }}
                >
                  添加新{itemName}
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Edit Project Modal */}
      <Modal
        open={!!editingProject}
        title={editingProject?._id ? `编辑${itemName}` : `添加新${itemName}`}
        onCancel={() => { if (!savingProject) setEditingProject(null); }}
        footer={[
          <Button key="cancel" onClick={() => setEditingProject(null)} disabled={savingProject}>
            取消
          </Button>,
          <Button
            key="submit"
            type="primary"
            loading={savingProject}
            disabled={!editingProject?.title.trim() || !editingProject?.description.trim()}
            onClick={() => editingProject && handleSaveProject(editingProject)}
          >
            保存
          </Button>,
        ]}
        width={720}
        style={{ top: 24 }}
      >
        {editingProject && (
          <Form layout="vertical" className="mt-4" disabled={savingProject}>
            {projectError && <Alert className="mb-4" showIcon type="error" message={projectError} />}
            <Form.Item
              label={productsOnly ? "产品名称" : "项目标题"}
              required
              tooltip="项目的名称，建议简短明了"
            >
              <Input
                value={editingProject.title}
                onChange={(e) =>
                  setEditingProject({
                    ...editingProject,
                    title: e.target.value,
                  })
                }
                placeholder={productsOnly ? "请输入产品名称" : "请输入项目标题"}
                size="large"
              />
            </Form.Item>
            <Form.Item
              label={productsOnly ? "产品简介" : "项目描述"}
              required
              tooltip="详细描述项目的功能和特点"
            >
              <TextArea
                value={editingProject.description}
                onChange={(e) =>
                  setEditingProject({
                    ...editingProject,
                    description: e.target.value,
                  })
                }
                placeholder={productsOnly ? "请输入产品简介" : "请输入项目描述"}
                rows={4}
                size="large"
              />
            </Form.Item>
            <Form.Item label="GitHub 地址" tooltip="项目的 GitHub 仓库地址">
              <Input
                value={editingProject.github || ""}
                onChange={(e) =>
                  setEditingProject({
                    ...editingProject,
                    github: e.target.value,
                  })
                }
                placeholder="请输入 GitHub 地址"
                prefix={<GithubOutlined className="text-gray-400" />}
                size="large"
              />
            </Form.Item>
            <Form.Item label={productsOnly ? "体验链接" : "项目地址"} tooltip="线上访问地址">
              <Input
                value={editingProject.url || ""}
                onChange={(e) =>
                  setEditingProject({ ...editingProject, url: e.target.value })
                }
                placeholder={productsOnly ? "请输入网页、App Store 等体验链接" : "请输入项目地址"}
                prefix={<LinkOutlined className="text-gray-400" />}
                size="large"
              />
            </Form.Item>
            {productsOnly && (
              <Form.Item label="产品截图地址">
                <Input
                  value={editingProject.imageUrl || ""}
                  onChange={(e) => setEditingProject({ ...editingProject, imageUrl: e.target.value })}
                  placeholder="请输入截图的图片链接"
                  size="large"
                />
              </Form.Item>
            )}
            <Form.Item label="标签" tooltip="用于分类和快速识别项目的关键词">
              <Input
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                placeholder="输入标签后按回车添加，支持逗号分隔"
                size="large"
                suffix={
                  <Text type="secondary" className="text-xs">
                    按回车或逗号添加
                  </Text>
                }
                onPressEnter={(e) => {
                  e.preventDefault();
                  const newTags = tagInput
                    .split(/[,，]/)
                    .map((tag) => tag.trim())
                    .filter(Boolean);
                  if (newTags.length > 0) {
                    setEditingProject({
                      ...editingProject,
                      tags: Array.from(
                        new Set([...editingProject.tags, ...newTags])
                      ),
                    });
                    setTagInput("");
                  }
                }}
              />
              <div className="mt-2">
                <Space size={[0, 8]} wrap>
                  {editingProject.tags.map((tag, index) => (
                    <Tag
                      key={index}
                      closable
                      className="rounded-full px-3 py-1"
                      onClose={() => {
                        setEditingProject({
                          ...editingProject,
                          tags: editingProject.tags.filter(
                            (_, i) => i !== index
                          ),
                        });
                      }}
                    >
                      {tag}
                    </Tag>
                  ))}
                </Space>
              </div>
            </Form.Item>
            <Form.Item label="状态" required tooltip="项目当前的开发状态">
              <Select
                value={editingProject.status}
                onChange={(value) =>
                  setEditingProject({
                    ...editingProject,
                    status: value,
                  })
                }
                options={[
                  { label: "计划中", value: "planned" },
                  { label: "进行中", value: "in-progress" },
                  { label: "已完成", value: "completed" },
                ]}
                size="large"
              />
            </Form.Item>
          </Form>
        )}
      </Modal>

      {/* Edit Category Modal */}
      <Modal
        open={!!editingCategory}
        title="编辑分类"
        onCancel={() => setEditingCategory(null)}
        footer={[
          <Button key="cancel" onClick={() => setEditingCategory(null)}>
            取消
          </Button>,
          <Button
            key="submit"
            type="primary"
            onClick={() =>
              editingCategory &&
              handleSaveCategory(editingCategory._id, editingCategory.data)
            }
          >
            保存
          </Button>,
        ]}
        width={520}
        style={{ top: 24 }}
      >
        {editingCategory && (
          <Form layout="vertical" className="mt-4">
            <Form.Item
              label="分类名称"
              required
              tooltip="分类的名称，用于区分不同类型的项目"
            >
              <Input
                value={editingCategory.data.name}
                onChange={(e) =>
                  setEditingCategory({
                    ...editingCategory,
                    data: { ...editingCategory.data, name: e.target.value },
                  })
                }
                placeholder="请输入分类名称"
                size="large"
              />
            </Form.Item>
            <Form.Item label="分类描述" required tooltip="对这个分类的简要说明">
              <Input.TextArea
                value={editingCategory.data.description}
                onChange={(e) =>
                  setEditingCategory({
                    ...editingCategory,
                    data: {
                      ...editingCategory.data,
                      description: e.target.value,
                    },
                  })
                }
                placeholder="请输入分类描述"
                size="large"
                rows={3}
              />
            </Form.Item>
          </Form>
        )}
      </Modal>
    </div>
  );
}
