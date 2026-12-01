'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { Alert, Button, Card, Col, Empty, Form, Input, Modal, Row, Spin, Statistic } from 'antd';
import { PlusOutlined } from '@ant-design/icons';

const PercentageChart = dynamic(() => import('../components/PercentageChart').then(module => module.PercentageChart), { ssr: false });
const FUNNEL_LIST_TTL = 120_000;
const FUNNEL_ANALYSIS_TTL = 20_000;
const FUNNEL_ANALYSIS_CACHE_LIMIT = 12;

interface FunnelAnalysis {
    funnel: { name: string };
    steps: { name: string; count: number; conversionRate: number; overallRate: number }[];
    totalConversionRate: number;
}

export type FunnelList = { data: { _id: string; name: string; steps: unknown[] }[]; timestamp: number };
export type FunnelAnalysisCache = Map<string, { data: FunnelAnalysis; expiresAt: number }>;

export default function FunnelTab({ range, list, setList, revision, cache }: {
    range: string;
    list: FunnelList | null;
    setList: (list: FunnelList | null) => void;
    revision: number;
    cache: FunnelAnalysisCache;
}) {
    const funnels = list?.data ?? [];
    const [selectedFunnel, setSelectedFunnel] = useState<string | null>(null);
    const [analysis, setAnalysis] = useState<FunnelAnalysis | null>(null);
    const [loading, setLoading] = useState(!list);
    const [modalOpen, setModalOpen] = useState(false);
    const [listRevision, setListRevision] = useState(0);
    const [listError, setListError] = useState(false);
    const [analysisError, setAnalysisError] = useState(false);
    const [creating, setCreating] = useState(false);
    const createPending = useRef(false);
    const [createError, setCreateError] = useState("");
    const [form] = Form.useForm();

    useEffect(() => {
        if (list && Date.now() - list.timestamp < FUNNEL_LIST_TTL) return;

        const controller = new AbortController();
        const { signal } = controller;
        queueMicrotask(() => {
            if (signal.aborted) return;
            setListError(false);
            if (!list) setLoading(true);
            fetch('/api/analytics/funnel', { signal })
                .then((response) => {
                    if (!response.ok) throw new Error(`HTTP ${response.status}`);
                    return response.json();
                })
                .then((data: FunnelList['data']) => {
                    if (!signal.aborted) setList({ data, timestamp: Date.now() });
                })
                .catch(() => {
                    if (!signal.aborted) setListError(true);
                })
                .finally(() => {
                    if (!signal.aborted) setLoading(false);
                });
        });
        return () => controller.abort();
    }, [list, listRevision, setList, revision]);

    useEffect(() => {
        setAnalysisError(false);
        if (!selectedFunnel) {
            setAnalysis(null);
            return;
        }

        const key = `${selectedFunnel}:${range}`;
        const cached = cache.get(key);
        cache.delete(key);
        if (cached && cached.expiresAt > Date.now()) {
            cache.set(key, cached);
            setAnalysis(cached.data);
            return;
        }

        setAnalysis(null);
        const controller = new AbortController();
        const { signal } = controller;
        fetch(`/api/analytics/funnel?id=${selectedFunnel}&range=${range}`, { signal })
            .then((response) => {
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                return response.json();
            })
            .then((data: FunnelAnalysis) => {
                if (signal.aborted) return;
                const oldest = cache.keys().next().value;
                if (cache.size >= FUNNEL_ANALYSIS_CACHE_LIMIT && oldest !== undefined) cache.delete(oldest);
                cache.set(key, { data, expiresAt: Date.now() + FUNNEL_ANALYSIS_TTL });
                setAnalysis(data);
            })
            .catch(() => {
                if (!signal.aborted) setAnalysisError(true);
            });
        return () => controller.abort();
    }, [selectedFunnel, range, revision, cache]);

    const handleCreate = async () => {
        if (createPending.current) return;
        createPending.current = true;
        setCreating(true);
        setCreateError("");
        try {
            const values = await form.validateFields();
            const steps = values.steps.map((step: { name: string; eventName: string }) => ({
                name: step.name.trim(), eventName: step.eventName.trim(),
            }));
            const response = await fetch('/api/analytics/funnel', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: values.name.trim(), steps }),
            });
            if (!response.ok) throw new Error("创建失败");
            setModalOpen(false);
            form.resetFields();
            setList(null);
            setListRevision(value => value + 1);
        } catch (error) {
            if (!(typeof error === "object" && error !== null && "errorFields" in error)) {
                setCreateError("无法创建漏斗，当前输入已保留，可以重试。");
            }
        } finally {
            createPending.current = false;
            setCreating(false);
        }
    };

    if (loading && !list) return <Spin />;

    if (listError && !list) return <Alert type="error" showIcon message="无法加载漏斗列表，请点击刷新重试。" />;

    return (
        <>
            <Row gutter={[16, 16]}>
                <Col xs={24} md={8}>
                    <Card
                        title="漏斗列表"
                        extra={
                            <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>
                                创建
                            </Button>
                        }
                    >
                        {funnels.length === 0 ? (
                            <Empty description="暂无漏斗" />
                        ) : (
                            <div className="space-y-2">
                                {funnels.map((funnel) => (
                                    <Card
                                        key={funnel._id}
                                        size="small"
                                        hoverable
                                        onClick={() => setSelectedFunnel(funnel._id)}
                                        style={{
                                            borderColor: selectedFunnel === funnel._id ? 'hsl(var(--primary))' : undefined,
                                        }}
                                    >
                                        <div className="font-medium">{funnel.name}</div>
                                        <div className="text-xs text-gray-500">{funnel.steps.length} 个步骤</div>
                                    </Card>
                                ))}
                            </div>
                        )}
                    </Card>
                </Col>
                <Col xs={24} md={16}>
                    {analysis ? (
                        <Card title={analysis.funnel.name}>
                            <PercentageChart label="漏斗各步骤转化占比" rows={analysis.steps.map((step, index) => ({
                                label: `${index + 1}. ${step.name}`,
                                value: step.overallRate,
                                note: `${step.count.toLocaleString('zh-CN')} 人`,
                            }))} />
                            <ol className="admin-funnel-steps">
                                {analysis.steps.map((step, index) => (
                                    <li key={index}>
                                        <span>{index + 1}. {step.name}</span>
                                        <span>{step.count.toLocaleString('zh-CN')} 人</span>
                                        {index > 0 && <span className="text-muted-foreground">较上一步 {step.conversionRate}%</span>}
                                    </li>
                                ))}
                            </ol>
                            <div className="mt-4 pt-4 border-t text-center">
                                <Statistic
                                    title="总转化率"
                                    value={analysis.totalConversionRate}
                                    suffix="%"
                                />
                            </div>
                        </Card>
                    ) : (
                        <Card>
                            {analysisError
                                ? <Alert type="error" showIcon message="无法加载漏斗分析，请点击刷新重试。" />
                                : selectedFunnel ? <Spin /> : <Empty description="选择一个漏斗查看分析" />}
                        </Card>
                    )}
                </Col>
            </Row>

            <Modal
                title="创建漏斗"
                open={modalOpen}
                onOk={handleCreate}
                onCancel={() => { if (!creating) setModalOpen(false); }}
                confirmLoading={creating}
                cancelButtonProps={{ disabled: creating }}
                okText="创建漏斗"
                maskClosable={false}
            >
                <Form form={form} layout="vertical" disabled={creating} initialValues={{ steps: [{}, {}] }}>
                    {createError && <Alert className="mb-4" type="error" showIcon message={createError} />}
                    <Form.Item name="name" label="漏斗名称" rules={[{ required: true, whitespace: true, message: "请输入漏斗名称" }]}>
                        <Input placeholder="如：注册转化漏斗" />
                    </Form.Item>
                    <Form.List name="steps">
                        {(fields, { add, remove }) => (
                            <>
                                {fields.map((field, index) => (
                                    <div key={field.key} className="mb-3 grid min-w-0 grid-cols-1 gap-x-2 rounded-md border border-zinc-200 p-3 sm:grid-cols-2">
                                        <Form.Item {...field} name={[field.name, 'name']} label={`步骤 ${index + 1}`} rules={[{ required: true, whitespace: true, message: "请输入步骤名称" }]}>
                                            <Input placeholder="步骤名称" />
                                        </Form.Item>
                                        <Form.Item {...field} name={[field.name, 'eventName']} label="事件名称" rules={[{ required: true, whitespace: true, message: "请输入事件名称" }]}>
                                            <Input placeholder="事件名称" />
                                        </Form.Item>
                                        {fields.length > 2 && (
                                            <Button className="justify-self-end sm:col-span-2" type="text" danger onClick={() => remove(field.name)}>
                                                移除步骤
                                            </Button>
                                        )}
                                    </div>
                                ))}
                                <Button type="dashed" onClick={() => add()} block>
                                    + 添加步骤
                                </Button>
                            </>
                        )}
                    </Form.List>
                </Form>
            </Modal>
        </>
    );
}
