"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import MarkdownEditor, { preloadAdminMarkdownEditor } from "@/app/admin/components/AdminMarkdownEditor";
import {
    App as AntApp,
    Alert,
    Button,
    Modal,
    Form,
    Input,
    Spin,
    Space,
    Typography,
    Switch,
} from "antd";

import type { TimelineEditorSettings } from "@/app/model/timeline";
import { readMarkdown } from "@/app/admin/components/readMarkdown";
import "@/styles/markdown.css";
import { timelinesBusiness } from "@/app/business/timelines";

const { Title } = Typography;

const EditTimelineContent = ({ params }: { params: { id: string } }) => {
    const { modal: adminModal } = AntApp.useApp();
    const router = useRouter();
    const [form] = Form.useForm<TimelineEditorSettings>();
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);
    const [saving, setSaving] = useState(false);
    const savePending = useRef(false);
    const [saveError, setSaveError] = useState("");
    const [content, setContent] = useState("");
    const [showSettingsDialog, setShowSettingsDialog] = useState(false);
    const [eventSettings, setEventSettings] = useState<TimelineEditorSettings>({
        title: "",
        description: "",
        isAdminOnly: false,
    });
    const [initialContentState, setInitialContentState] = useState("");

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        preloadAdminMarkdownEditor();
        setLoading(true);
        setLoadError(false);

        timelinesBusiness.getTimelineEvent(params.id, signal).then(async event => {
            const markdown = event.ossPath ? await readMarkdown(event.ossPath, signal) : "";
            if (signal.aborted) return;
            const settings = {
                title: event.title || "",
                description: event.description || "",
                isAdminOnly: event.isAdminOnly ?? false,
            };
            setInitialContentState(markdown);
            setContent(markdown);
            setEventSettings(settings);
            form.setFieldsValue(settings);
        }).catch(() => {
            if (!signal.aborted) setLoadError(true);
        }).finally(() => {
            if (!signal.aborted) setLoading(false);
        });

        return () => controller.abort();
    }, [params.id, form]);

    const hasUnsavedContent = content !== initialContentState && Boolean(content.trim());

    useEffect(() => {
        if (!hasUnsavedContent) return;
        const handleBeforeUnload = (e: BeforeUnloadEvent) => {
            e.preventDefault();
            e.returnValue = '您有未保存的更改，确定要离开吗？';
        };

        window.addEventListener('beforeunload', handleBeforeUnload);
        return () => window.removeEventListener('beforeunload', handleBeforeUnload);
    }, [hasUnsavedContent]);

    // 打开设置对话框
    const handleSave = useCallback(() => {
        if (!content.trim()) {
            adminModal.warning({
                title: "内容为空",
                content: "请输入时间轴详情内容后再保存",
            });
            return;
        }
        setSaveError("");
        setShowSettingsDialog(true);
    }, [adminModal, content]);

    // 保存时间轴事件
    const saveEvent = async (formValues: TimelineEditorSettings) => {
        if (savePending.current) return;
        savePending.current = true;
        setSaving(true);
        setSaveError("");
        try {

            // 1. 上传 Markdown 内容到 OSS
            const markdownBlob = new Blob([content], {
                type: "text/markdown; charset=UTF-8",
            });
            const formData = new FormData();
            formData.append("file", markdownBlob, `timeline-${Date.now()}.md`);
            formData.append("directory", "timelines");

            const uploadResponse = await fetch("/api/upload", {
                method: "POST",
                body: formData,
            });

            if (!uploadResponse.ok) {
                const error = await uploadResponse.json();
                console.error("上传失败详情:", {
                    status: uploadResponse.status,
                    statusText: uploadResponse.statusText,
                    error: error,
                });
                throw new Error(
                    error.error ||
                    `上传文件失败: ${uploadResponse.status} ${uploadResponse.statusText}`
                );
            }

            const { url: ossPath } = await uploadResponse.json();

            await timelinesBusiness.updateTimelineContent(params.id, {
                ...formValues,
                isAdminOnly: formValues.isAdminOnly ?? false,
                ossPath,
            });

            setInitialContentState(content);
            setShowSettingsDialog(false);
            adminModal.success({
                title: "保存成功",
                content: "时间轴详情已成功保存",
                onOk: () => router.push("/admin/timelines"),
            });
        } catch (error) {
            setSaveError(error instanceof Error ? error.message : "保存失败，请重试");
        } finally {
            savePending.current = false;
            setSaving(false);
        }
    };

    const handleFormSubmit = async (values: TimelineEditorSettings) => {
        setEventSettings(values);
        await saveEvent(values);
    };

    return (
        <div className="flex h-dvh flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-background px-4 py-3 sm:px-6">
                <Title level={4} style={{ margin: 0 }}>{eventSettings.title || '编辑时间轴详情'}</Title>
                <Space>
                    <Button
                        onClick={() => {
                            if (hasUnsavedContent) {
                                adminModal.confirm({
                                    title: '确认离开',
                                    content: '您有未保存的更改，确定要离开吗？',
                                    onOk: () => router.push("/admin/timelines"),
                                });
                            } else {
                                router.push("/admin/timelines");
                            }
                        }}
                        disabled={saving}
                    >
                        取消
                    </Button>
                    <Button type="primary" onClick={handleSave} loading={saving} disabled={loading || loadError || !content.trim()}>
                        保存
                    </Button>
                </Space>
            </div>

            <div className="min-h-0 flex-1">
                {loadError ? (
                    <Alert className="m-4" type="error" showIcon message="无法加载时间笔记正文，请返回列表后重试。" />
                ) : loading ? (
                    <div className="flex justify-center items-center h-full">
                        <Spin size="large" tip="正在加载编辑器..." />
                    </div>
                ) : (
                    <MarkdownEditor
                        key={`editor-${params.id}`} // 使用key确保编辑器在ID变化时重新初始化
                        initialContent={initialContentState}
                        onChange={setContent}
                    />
                )}
            </div>

            <Modal
                title="时间轴事件设置"
                open={showSettingsDialog}
                onCancel={() => { if (!saving) setShowSettingsDialog(false); }}
                footer={null}
                width={500}
                maskClosable={false}
            >
                <Form
                    form={form}
                    layout="vertical"
                    onFinish={handleFormSubmit}
                    initialValues={eventSettings}
                    disabled={saving}
                >
                    {saveError && <Alert className="mb-4" type="error" showIcon message={saveError} />}
                    <Form.Item
                        name="title"
                        label="事件标题"
                        rules={[{ required: true, message: "请输入事件标题" }]}
                    >
                        <Input placeholder="请输入事件标题" />
                    </Form.Item>

                    <Form.Item
                        name="description"
                        label="事件描述"
                        rules={[{ required: true, message: "请输入事件描述" }]}
                    >
                        <Input.TextArea rows={4} placeholder="请输入事件描述" />
                    </Form.Item>

                    <Form.Item
                        name="isAdminOnly"
                        label="仅管理员可见"
                        valuePropName="checked"
                    >
                        <Switch />
                    </Form.Item>

                    <Form.Item className="mb-0 text-right">
                        <Button
                            className="mr-2"
                            onClick={() => setShowSettingsDialog(false)}
                        >
                            取消
                        </Button>
                        <Button type="primary" htmlType="submit" loading={saving}>
                            确认并保存
                        </Button>
                    </Form.Item>
                </Form>
            </Modal>
        </div>
    );
};

export default EditTimelineContent; 
