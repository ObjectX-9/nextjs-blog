'use client';

import { useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import MarkdownEditor from "@/app/admin/components/AdminMarkdownEditor";
import { App as AntApp, Alert, Modal, Button, Input, Space, Typography, DatePicker, Switch } from 'antd';
import { timelinesBusiness } from '@/app/business/timelines';
import dayjs from 'dayjs';
import "@/styles/markdown.css";

const { Title } = Typography;

const initialContent = `# 开始编写你的时间轴详情...

## 事件概述

## 详细描述

## 收获与感悟
`;

// 从 Markdown 内容中提取标题
function extractTitle(content: string): string {
    const titleMatch = content.match(/^#\s+(.+)$/m);
    return titleMatch ? titleMatch[1].trim() : '新时间轴事件';
}

export default function NewTimelinePage() {
    const { message } = AntApp.useApp();
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const savePending = useRef(false);
    const [saveError, setSaveError] = useState("");
    const [confirmDiscard, setConfirmDiscard] = useState(false);
    const [content, setContent] = useState(initialContent);
    const editorDraft = useRef(initialContent);
    const [showSettingsForm, setShowSettingsForm] = useState(false);
    const [eventSettings, setEventSettings] = useState({
        title: '',
        description: '',
        location: '',
        year: new Date().getFullYear(),
        month: new Date().getMonth() + 1,
        day: new Date().getDate(),
        isAdminOnly: false,
    });

    // 打开设置表单
    const handleSave = useCallback(() => {
        const title = extractTitle(content);
        editorDraft.current = content;
        setEventSettings(prev => ({ ...prev, title: prev.title || title }));
        setShowSettingsForm(true);
    }, [content]);

    // 保存时间轴事件
    const saveEvent = async () => {
        if (savePending.current || !eventSettings.title.trim() || !eventSettings.description.trim() || !content.trim()) return;
        savePending.current = true;
        setSaveError("");
        try {
            setLoading(true);

            // 1. 上传 Markdown 内容到 OSS
            const markdownBlob = new Blob([content], { type: 'text/markdown' });
            const formData = new FormData();
            formData.append('file', markdownBlob, `timeline-${Date.now()}.md`);
            formData.append('directory', 'timelines'); // 指定目录

            const uploadResponse = await fetch('/api/upload', {
                method: 'POST',
                body: formData,
            });

            if (!uploadResponse.ok) {
                const error = await uploadResponse.json();
                throw new Error(error.error || '上传文件失败');
            }

            const { url: ossPath } = await uploadResponse.json();

            // 2. 保存时间轴事件信息
            const response = await timelinesBusiness.createTimelineEvent({
                title: eventSettings.title.trim(),
                description: eventSettings.description.trim(),
                location: eventSettings.location || undefined,
                year: eventSettings.year,
                month: eventSettings.month,
                day: eventSettings.day,
                ossPath,
                isAdminOnly: eventSettings.isAdminOnly,
            });

            if (!response) throw new Error("保存失败，请重试");
            if (response) {
                // 3. 跳转到时间轴管理页
                router.push('/admin/timelines');
                message.success('保存成功');
            }
        } catch (error) {
            setSaveError(error instanceof Error ? error.message : '保存失败，请重试');
        } finally {
            savePending.current = false;
            setLoading(false);
        }
    };

    return (
        <div className="flex h-dvh flex-col">
            {!showSettingsForm ? (
                <>
                    {/* 编辑器工具栏 */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-background px-4 py-3 sm:px-6">
                        <Title level={4} style={{ margin: 0 }}>新建时间轴详情</Title>
                        <Space>
                            <Button onClick={() => { if (content !== initialContent || eventSettings.title) setConfirmDiscard(true); else router.push("/admin/timelines"); }} disabled={loading}>
                                取消
                            </Button>
                            <Button type="primary" onClick={handleSave} disabled={!content.trim()} loading={loading}>
                                {loading ? '保存中...' : '保存'}
                            </Button>
                        </Space>
                    </div>

                    {/* MarkdownEditor */}
                    <div className="min-h-0 flex-1">
                        <MarkdownEditor
                            initialContent={editorDraft.current}
                            onChange={setContent}
                        />
                    </div>
                </>
            ) : (
                <>
                    {/* 设置表单工具栏 */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-background px-4 py-3 sm:px-6">
                        <Title level={4} style={{ margin: 0 }}>设置时间轴事件信息</Title>
                        <Space>
                            <Button onClick={() => setShowSettingsForm(false)} disabled={loading}>
                                返回编辑
                            </Button>
                            <Button type="primary" onClick={saveEvent} loading={loading} disabled={!eventSettings.title.trim() || !eventSettings.description.trim()}>
                                {loading ? '保存中...' : '确认保存'}
                            </Button>
                        </Space>
                    </div>

                    {/* 设置表单 */}
                    <div className="min-h-0 flex-1 overflow-auto bg-muted/40 p-4 sm:p-6">
                        <div className="admin-settings-panel mx-auto max-w-2xl">
                            <fieldset disabled={loading} className="min-w-0 space-y-6">
                                {saveError && <Alert type="error" showIcon message={saveError} />}
                                <div>
                                    <Typography.Text className="block mb-2 font-medium">事件标题</Typography.Text>
                                    <Input
                                        size="large"
                                        value={eventSettings.title}
                                        onChange={(e) => setEventSettings(prev => ({ ...prev, title: e.target.value }))}
                                        placeholder="请输入事件标题"
                                    />
                                </div>
                                <div>
                                    <label htmlFor="timeline-description" className="block mb-2 font-medium">事件描述</label>
                                    <Input.TextArea
                                        id="timeline-description"
                                        rows={4}
                                        size="large"
                                        value={eventSettings.description}
                                        onChange={(e) => setEventSettings(prev => ({ ...prev, description: e.target.value }))}
                                        placeholder="请输入事件描述"
                                    />
                                </div>
                                <div>
                                    <Typography.Text className="block mb-2 font-medium">发生地点</Typography.Text>
                                    <Input
                                        size="large"
                                        value={eventSettings.location}
                                        onChange={(e) => setEventSettings(prev => ({ ...prev, location: e.target.value }))}
                                        placeholder="请输入发生地点（可选）"
                                    />
                                </div>
                                <div>
                                    <Typography.Text className="block mb-2 font-medium">事件日期</Typography.Text>
                                    <DatePicker
                                        size="large"
                                        value={dayjs(`${eventSettings.year}-${eventSettings.month.toString().padStart(2, '0')}-${eventSettings.day.toString().padStart(2, '0')}`)}
                                        onChange={(date) => {
                                            if (date) {
                                                setEventSettings(prev => ({
                                                    ...prev,
                                                    year: date.year(),
                                                    month: date.month() + 1,
                                                    day: date.date(),
                                                }));
                                            }
                                        }}
                                        className="w-full"
                                    />
                                </div>
                                <div className="flex items-center justify-between">
                                    <Typography.Text className="font-medium">仅管理员可见</Typography.Text>
                                    <Switch
                                        checked={eventSettings.isAdminOnly}
                                        onChange={(checked) => setEventSettings(prev => ({ ...prev, isAdminOnly: checked }))}
                                    />
                                </div>
                            </fieldset>
                        </div>
                    </div>
                </>
            )}
            <Modal title="放弃未保存的时间笔记？" open={confirmDiscard} onCancel={() => setConfirmDiscard(false)} onOk={() => router.push("/admin/timelines")} okText="放弃修改" okButtonProps={{ danger: true }} cancelText="继续编辑" />
        </div>
    );
} 
