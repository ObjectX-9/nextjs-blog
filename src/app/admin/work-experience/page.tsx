"use client";

import { useRef, useState, useEffect } from "react";
import {
  IWorkExperience,
  IWorkExperienceBase,
} from "@/app/model/work-experience";
import {
  App as AntApp,
  Alert,
  Empty,
  Spin,
  Button,
  Card,
  Form,
  Input,
  Modal,
  Typography,
  Layout,
  Space,
  DatePicker,
  Checkbox,
} from "antd";
import {
  PlusOutlined,
  DeleteOutlined,
  EditOutlined,
  GlobalOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { workExperienceBusiness } from "@/app/business/work-experience";

const { Title, Text, Paragraph } = Typography;
const { Content } = Layout;
const { TextArea } = Input;

export default function WorkExperienceManagementPage() {
  const { message, modal: adminModal } = AntApp.useApp();
  const [items, setItems] = useState<IWorkExperience[]>([]);
  const [editingItem, setEditingItem] = useState<IWorkExperienceBase | null>(
    null
  );
  const [isLoading, setIsLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const savePending = useRef(false);
  const [loadError, setLoadError] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [form] = Form.useForm();

  useEffect(() => {
    fetchWorkExperiences();
  }, []);

  const fetchWorkExperiences = async () => {
    setIsLoading(true);
    setLoadError(false);
    try {
      const workExperiences = await workExperienceBusiness.getWorkExperiences();
      setItems(workExperiences);
    } catch (error) {
      setLoadError(true);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveItem = async () => {
    if (savePending.current) return;
    savePending.current = true;
    setSaving(true);
    setSaveError("");
    try {
      const values = await form.validateFields();
      if (!values.isCurrentJob && values.endDate?.isBefore(values.startDate, "day")) {
        form.setFields([{ name: "endDate", errors: ["结束日期不能早于开始日期"] }]);
        return;
      }

      const formData = {
        ...editingItem,
        ...values,
        startDate: values.startDate.format("YYYY-MM-DD"),
        endDate: values.isCurrentJob ? null : values.endDate?.format("YYYY-MM-DD"),
      };
      const isUpdate = !!editingItem?._id;
      const result = isUpdate
        ? await workExperienceBusiness.updateWorkExperience(formData)
        : await workExperienceBusiness.createWorkExperience(formData);
      if (!result) throw new Error("保存失败");

      await fetchWorkExperiences();
      setEditingItem(null);
      form.resetFields();
      message.success(isUpdate ? "更新成功" : "创建成功");
    } catch (error) {
      if (!(typeof error === "object" && error !== null && "errorFields" in error)) {
        setSaveError("保存失败，当前输入已保留，可以重试。");
      }
    } finally {
      savePending.current = false;
      setSaving(false);
    }
  };

  const handleDeleteItem = async (id: string) => {
    adminModal.confirm({
      title: "确认删除",
      content: "确定要删除这条工作经历吗？此操作不可恢复。",
      okText: "确认",
      cancelText: "取消",
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          const response = await workExperienceBusiness.deleteWorkExperience(id);
          if (response) {
            await fetchWorkExperiences();
            message.success("删除成功");
          } else {
            throw new Error("Failed to delete work experience");
          }
        } catch (error) {
          message.error("删除失败，请重试");
        }
      },
    });
  };

  const handleAddItem = () => {
    form.resetFields();
    setEditingItem({
      _id: "",
      company: "",
      companyUrl: "",
      position: "",
      description: "",
      startDate: "",
      endDate: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleEditItem = (item: IWorkExperience) => {
    form.setFieldsValue({
      ...item,
      startDate: dayjs(item.startDate),
      endDate: item.endDate ? dayjs(item.endDate) : null,
      isCurrentJob: item.endDate === null,
    });
    setEditingItem(item);
  };

  const ensureHttps = (url: string) => {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://')) {
      return url;
    }
    return `https://${url}`;
  };

  return (
    <Layout className="min-w-0">
      <Content className="min-w-0">
        <div className="min-w-0">
          <div className="admin-page-heading">
            <Title level={2} className="!mb-0">
              工作经历管理
            </Title>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={handleAddItem}
              size="large"
            >
              添加经历
            </Button>
          </div>

          {isLoading && <div className="p-4 text-center"><Spin /></div>}
          {loadError && <Alert className="mb-4" type="error" showIcon message="无法加载工作经历" action={<Button onClick={fetchWorkExperiences}>重试</Button>} />}
          {!isLoading && !loadError && !items.length && <Empty description="暂无工作经历" image={Empty.PRESENTED_IMAGE_SIMPLE} />}

          <div className="space-y-4">
            {items.map((item) => (
              <Card
                key={item._id}
                size="small"
                className="w-full"
                actions={[
                  <Button
                    key="edit"
                    type="link"
                    icon={<EditOutlined />}
                    onClick={() => handleEditItem(item)}
                  >
                    编辑
                  </Button>,
                  <Button
                    key="delete"
                    type="link"
                    danger
                    icon={<DeleteOutlined />}
                    onClick={() => handleDeleteItem(item._id)}
                  >
                    删除
                  </Button>,
                ]}
              >
                <div className="space-y-2">
                  <Space direction="vertical" size={1}>
                    <div className="flex items-center gap-2">
                      <Text strong className="text-lg">
                        {item.company}
                      </Text>
                      {item.companyUrl && (
                        <a
                          href={ensureHttps(item.companyUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-500 hover:text-blue-600"
                        >
                          <GlobalOutlined />
                        </a>
                      )}
                    </div>
                    <Text type="secondary">{item.position}</Text>
                  </Space>
                  <Paragraph className="!mb-1 whitespace-pre-wrap">
                    {item.description}
                  </Paragraph>
                  <Text type="secondary" className="text-sm">
                    {item.startDate} ~ {item.endDate || "至今"}
                  </Text>
                </div>
              </Card>
            ))}
          </div>

          <Modal
            title={
              <Title level={4} className="!mb-0">
                {editingItem?._id ? "编辑工作经历" : "添加工作经历"}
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
            <Form form={form} layout="vertical" disabled={saving} className="mt-6">
              {saveError && <Alert className="mb-4" type="error" showIcon message={saveError} />}
              <Form.Item
                name="company"
                label="公司名称"
                rules={[{ required: true, message: "请输入公司名称" }]}
              >
                <Input placeholder="请输入公司名称" />
              </Form.Item>

              <Form.Item
                name="companyUrl"
                label="公司网址"
                rules={[{ type: "url", message: "请输入有效的URL" }]}
              >
                <Input
                  placeholder="请输入公司网址"
                  prefix={<GlobalOutlined className="text-gray-400" />}
                />
              </Form.Item>

              <Form.Item
                name="position"
                label="职位"
                rules={[{ required: true, message: "请输入职位" }]}
              >
                <Input placeholder="请输入职位" />
              </Form.Item>

              <Form.Item
                name="description"
                label="工作描述"
                rules={[{ required: true, message: "请输入工作描述" }]}
              >
                <TextArea
                  placeholder="请输入工作描述"
                  rows={4}
                  showCount
                  maxLength={500}
                />
              </Form.Item>

              <Form.Item
                name="startDate"
                label="开始时间"
                rules={[{ required: true, message: "请选择开始时间" }]}
              >
                <DatePicker className="w-full" />
              </Form.Item>

              <Form.Item
                noStyle
                shouldUpdate={(prevValues, currentValues) =>
                  prevValues?.isCurrentJob !== currentValues?.isCurrentJob
                }
              >
                {({ getFieldValue }) => (
                  <Form.Item
                    name="endDate"
                    label="结束时间"
                    rules={[
                      {
                        required: !getFieldValue("isCurrentJob"),
                        message: "请选择结束时间",
                      },
                    ]}
                  >
                    <DatePicker
                      className="w-full"
                      disabled={getFieldValue("isCurrentJob")}
                    />
                  </Form.Item>
                )}
              </Form.Item>

              <Form.Item name="isCurrentJob" valuePropName="checked">
                <Checkbox>至今</Checkbox>
              </Form.Item>
            </Form>
          </Modal>
        </div>
      </Content>
    </Layout>
  );
}
