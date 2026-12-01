"use client";

import { useRef, useState, useCallback } from "react";
import {
  App as AntApp,
  Alert,
  Empty,
  Button,
  Card,
  Form,
  Input,
  Modal,
  Typography,
  Layout,
  Row,
  Col,
  Space,
  Tooltip,
  Spin,
  Pagination,
} from "antd";
import {
  PlusOutlined,
  DeleteOutlined,
  EditOutlined,
  ShopOutlined,
  LinkOutlined,
} from "@ant-design/icons";
import { workspaceBusiness } from "@/app/business/workspace";
import { useAdminPagination } from "@/hooks/useAdminPagination";
import { workspacePageSize } from "../first-page-data";
import { IWorkspaceItem } from "@/app/model/workspace-item";

const { Title, Text } = Typography;
const { Content } = Layout;

async function loadPage(page: number, limit: number, signal: AbortSignal) {
  const { items, pagination } = await workspaceBusiness.getWorkspaceItems({ page, limit }, signal);
  return { items, total: pagination.total };
}

export default function WorkspacesPage() {
  const { message, modal: adminModal } = AntApp.useApp();
  const { items, page, pageSize, total, loading, error, setPage, refresh } = useAdminPagination(loadPage, workspacePageSize);
  const [editingItem, setEditingItem] = useState<IWorkspaceItem | null>(null);
  const [saving, setSaving] = useState(false);
  const savePending = useRef(false);
  const [saveError, setSaveError] = useState("");
  const [form] = Form.useForm();

  const handleSaveItem = useCallback(async () => {
    if (savePending.current) return;
    savePending.current = true;
    setSaving(true);
    setSaveError("");
    try {
      const values = await form.validateFields();

      if (editingItem?._id) {
        await workspaceBusiness.updateWorkspaceItem({ ...editingItem, ...values });
        refresh();
        message.success("更新成功");
      } else {
        await workspaceBusiness.createWorkspaceItem(values);
        refresh(true);
        message.success("添加成功");
      }

      setEditingItem(null);
      form.resetFields();
    } catch (error) {
      if (!(typeof error === "object" && error !== null && "errorFields" in error)) {
        setSaveError("保存失败，当前输入已保留，可以重试。");
      }
    } finally {
      savePending.current = false;
      setSaving(false);
    }
  }, [editingItem, form, message, refresh]);

  const handleDeleteItem = useCallback(async (id: string) => {
    adminModal.confirm({
      title: "确认删除",
      content: "确定要删除这个工作空间吗？此操作不可恢复。",
      okText: "确认删除",
      cancelText: "取消",
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          await workspaceBusiness.deleteWorkspaceItem(id);
          refresh();
          message.success("删除成功");
        } catch (error) {
          message.error("删除失败，请重试");
        }
      },
    });
  }, [adminModal, message, refresh]);

  const handleAddItem = useCallback(() => {
    form.resetFields();
    setEditingItem({
      _id: "",
      product: "",
      specs: "",
      buyAddress: "",
      buyLink: "",
    });
  }, [form]);

  const handleEditItem = useCallback(
    (item: IWorkspaceItem) => {
      form.setFieldsValue(item);
      setEditingItem(item);
    },
    [form]
  );

  return (
    <Layout className="min-w-0">
      <Content className="min-w-0">
        <div className="min-w-0">
          <div className="admin-page-heading">
            <Title level={2} className="!mb-0">
              工作空间管理
            </Title>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={handleAddItem}
              size="large"
            >
              添加工作空间
            </Button>
          </div>

          {!!error && <Alert className="mb-4" type="error" showIcon message="无法加载工作空间" action={<Button onClick={() => refresh()}>重试</Button>} />}
          {!loading && !error && !items.length && <Empty description="暂无工作空间" image={Empty.PRESENTED_IMAGE_SIMPLE} />}

          <div className="space-y-4">
            <Spin spinning={loading}>
              <Row gutter={[16, 16]}>
                {items.map((item) => (
                  <Col xs={24} key={item._id}>
                    <Card
                      hoverable
                      size="small"
                      className="overflow-hidden"
                      actions={[
                        <Tooltip title="编辑" key="edit">
                          <Button
                            type="link"
                            icon={<EditOutlined />}
                            onClick={() => handleEditItem(item)}
                          >
                            编辑
                          </Button>
                        </Tooltip>,
                        <Tooltip title="删除" key="delete">
                          <Button
                            type="link"
                            danger
                            icon={<DeleteOutlined />}
                            onClick={() => handleDeleteItem(item._id!)}
                          >
                            删除
                          </Button>
                        </Tooltip>,
                      ]}
                    >
                      <div className="flex flex-col space-y-2">
                        <Space className="flex-wrap" size={[0, 8]}>
                          <Text strong className="text-base">
                            {item.product}
                          </Text>
                          <Text type="secondary" className="text-sm ml-2">
                            {item.specs}
                          </Text>
                        </Space>
                        <div className="space-y-1">
                          <div className="flex items-start gap-2">
                            <ShopOutlined className="mt-1 text-gray-400 flex-shrink-0" />
                            <Text className="break-all">{item.buyAddress}</Text>
                          </div>
                          {item.buyLink && (
                            <div className="flex items-start gap-2">
                              <LinkOutlined className="mt-1 text-gray-400 flex-shrink-0" />
                              <a
                                href={item.buyLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="admin-text-link break-all"
                              >
                                {item.buyLink}
                              </a>
                            </div>
                          )}
                        </div>
                      </div>
                    </Card>
                  </Col>
                ))}
              </Row>
            </Spin>
            {total > pageSize && <Pagination current={page} pageSize={pageSize} total={total} showSizeChanger={false} onChange={setPage} />}
          </div>

          <Modal
            title={
              <Title level={4} className="!mb-0">
                {editingItem?._id ? "编辑工作空间" : "添加工作空间"}
              </Title>
            }
            open={!!editingItem}
            maskClosable={false}
            onCancel={() => {
              if (savePending.current) return;
              setSaveError("");
              setEditingItem(null);
              form.resetFields();
            }}
            footer={[
              <Button
                key="cancel"
                disabled={saving}
                onClick={() => {
                  setSaveError("");
                  setEditingItem(null);
                  form.resetFields();
                }}
              >
                取消
              </Button>,
              <Button key="submit" type="primary" loading={saving} onClick={handleSaveItem}>
                保存
              </Button>,
            ]}
            width={720}
            destroyOnClose
            centered
          >
            <Form
              form={form}
              layout="vertical" disabled={saving}
              initialValues={editingItem || {}}
              className="mt-6"
            >
              {saveError && <Alert className="mb-4" type="error" showIcon message={saveError} />}
              <Form.Item
                name="product"
                label="产品"
                rules={[{ required: true, message: "请输入产品名称" }]}
              >
                <Input placeholder="请输入产品名称" />
              </Form.Item>

              <Form.Item
                name="specs"
                label="规格"
                rules={[{ required: true, message: "请输入产品规格" }]}
              >
                <Input placeholder="请输入产品规格" />
              </Form.Item>

              <Form.Item
                name="buyAddress"
                label="购买地址"
                rules={[{ required: true, message: "请输入购买地址" }]}
              >
                <Input
                  placeholder="请输入购买地址"
                  prefix={<ShopOutlined className="text-gray-400" />}
                />
              </Form.Item>

              <Form.Item
                name="buyLink"
                label="购买链接"
                rules={[{ type: "url", message: "请输入有效的URL" }]}
              >
                <Input
                  placeholder="http:// 或 https://"
                  prefix={<LinkOutlined className="text-gray-400" />}
                />
              </Form.Item>
            </Form>
          </Modal>
        </div>
      </Content>
    </Layout>
  );
}
