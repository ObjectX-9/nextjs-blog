'use client';

import { useEffect, useState } from 'react';
import { Alert, Card, Col, Empty, Row, Spin, Statistic, Table, Tag } from 'antd';

const EVENT_CACHE_TTL = 120_000;

interface EventSummary {
    total: number;
    topEvents: { eventName: string; eventCategory: string; count: number; uniqueUsers: number }[];
    eventCategories: { _id: string | null; count: number }[];
}

export type EventSummaryCache = Map<string, { data: EventSummary; timestamp: number }>;

export default function EventsTab({ range, cache, revision }: { range: string; cache: EventSummaryCache; revision: number }) {
    const [events, setEvents] = useState<EventSummary | null>(() => cache.get(range)?.data ?? null);
    const [loading, setLoading] = useState(() => !cache.has(range));
    const [error, setError] = useState(false);

    useEffect(() => {
        const cached = cache.get(range);
        setEvents(cached?.data ?? null);
        setError(false);
        setLoading(!cached);
        if (cached && Date.now() - cached.timestamp < EVENT_CACHE_TTL) return;

        const controller = new AbortController();
        fetch(`/api/analytics/events?range=${range}&view=summary`, { signal: controller.signal })
            .then(res => {
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                return res.json();
            })
            .then((data: EventSummary) => {
                if (controller.signal.aborted) return;
                cache.set(range, { data, timestamp: Date.now() });
                setEvents(data);
            })
            .catch(() => {
                if (!controller.signal.aborted) setError(true);
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, [range, cache, revision]);

    if (loading) return <Spin />;
    if (error) return <Alert type="error" showIcon message="无法加载事件数据，请点击刷新重试。" />;

    return (
        <Row gutter={[16, 16]}>
            <Col span={24}>
                <Card title={`事件总数: ${events?.total || 0}`}>
                    <Table
                        dataSource={events?.topEvents || []}
                        rowKey={(r: any) => r.eventName + r.eventCategory}
                        size="small"
                        pagination={false}
                        columns={[
                            { title: '事件名称', dataIndex: 'eventName' },
                            { title: '分类', dataIndex: 'eventCategory', responsive: ['sm'], render: (v) => <Tag>{v}</Tag> },
                            { title: '触发次数', dataIndex: 'count', align: 'right' },
                            { title: '独立用户', dataIndex: 'uniqueUsers', align: 'right' },
                        ]}
                        locale={{ emptyText: <Empty description="暂无事件数据" /> }}
                    />
                </Card>
            </Col>
            <Col span={24}>
                <Card title="事件分类统计">
                    <Row gutter={16}>
                        {events?.eventCategories?.map((cat: any, i: number) => (
                            <Col key={i} xs={12} sm={8} md={6}>
                                <Card size="small">
                                    <Statistic title={cat._id} value={cat.count} />
                                </Card>
                            </Col>
                        ))}
                    </Row>
                    {(!events?.eventCategories || events.eventCategories.length === 0) && (
                        <Empty description="暂无数据" />
                    )}
                </Card>
            </Col>
        </Row>
    );
}
