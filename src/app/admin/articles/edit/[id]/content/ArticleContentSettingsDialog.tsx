"use client";

import { Alert, App as AntApp, Button, Form, Input, Modal, Select } from "antd";
import { useArticleCategoryOptions } from "@/app/admin/articles/useArticleCategoryOptions";
import { ArticleStatus } from "@/app/model/article";

export type ArticleContentSettings = {
  title: string;
  categoryId: string;
  status: ArticleStatus;
};

type Props = {
  open: boolean;
  initialValues: ArticleContentSettings;
  saving: boolean;
  saveError: string;
  onCancel: () => void;
  onSave: (values: ArticleContentSettings) => Promise<boolean>;
};

export default function ArticleContentSettingsDialog({ open, initialValues, saving, saveError, onCancel, onSave }: Props) {
  const { message } = AntApp.useApp();
  const { categories, loadingCategories, categoriesError, retryCategories } = useArticleCategoryOptions(open);

  return (
    <Modal
      title="文章设置"
      open={open}
      onCancel={() => { if (!saving) onCancel(); }}
      footer={null}
      width={500}
      maskClosable={false}
    >
      <Form<ArticleContentSettings>
        layout="vertical"
        onFinish={async (values) => {
          if (await onSave(values)) message.success("保存成功");
        }}
        initialValues={initialValues}
        disabled={saving}
      >
        {saveError && <Alert className="mb-4" type="error" showIcon message={saveError} />}
        {categoriesError && <Alert className="mb-4" type="error" showIcon message="无法加载文章分类" action={<Button size="small" onClick={retryCategories}>重试</Button>} />}
        <Form.Item
          name="title"
          label="文章标题"
          rules={[{ required: true, whitespace: true, message: "请输入文章标题" }]}
        >
          <Input placeholder="请输入文章标题" />
        </Form.Item>

        <Form.Item
          name="categoryId"
          label="文章分类"
          rules={[{ required: true, message: "请选择文章分类" }]}
        >
          <Select placeholder="请选择分类" loading={loadingCategories}>
            {categories.map(category => (
              <Select.Option key={category._id} value={category._id}>
                {category.name}
              </Select.Option>
            ))}
          </Select>
        </Form.Item>

        <Form.Item
          name="status"
          label="文章状态"
          rules={[{ required: true, message: "请选择文章状态" }]}
        >
          <Select>
            <Select.Option value={ArticleStatus.DRAFT}>草稿</Select.Option>
            <Select.Option value={ArticleStatus.PUBLISHED}>发布</Select.Option>
          </Select>
        </Form.Item>

        <Form.Item className="mb-0 text-right">
          <Button className="mr-2" onClick={onCancel}>继续编辑</Button>
          <Button type="primary" htmlType="submit" loading={saving}>确认并保存</Button>
        </Form.Item>
      </Form>
    </Modal>
  );
}
