'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import dynamic from 'next/dynamic';
import { DeferredChart } from '../components/DeferredChart';
import type { DailyStat } from './TrafficTrendChart';
import type { EventSummaryCache } from './EventsTab';
import type { FunnelAnalysisCache, FunnelList } from './FunnelTab';
import { analyticsOverviewUrl as overviewUrl, defaultAnalyticsRange as DEFAULT_RANGE } from '../first-page-data';
import {
    Alert,
    Card,
    Statistic,
    Row,
    Col,
    Select,
    Button,
    Tabs,
    Typography,
    Tag,
    Space,
    Empty,
    Spin,
} from 'antd';
import {
    ReloadOutlined,
    EyeOutlined,
    UserOutlined,
    ClockCircleOutlined,
    RiseOutlined,
} from '@ant-design/icons';

const TrafficTrendChart = dynamic(() => import('./TrafficTrendChart').then(module => module.TrafficTrendChart), { ssr: false });
const PercentageChart = dynamic(() => import('../components/PercentageChart').then(module => module.PercentageChart), { ssr: false });
const EventsTab = dynamic(() => import('./EventsTab'), { loading: () => <Spin /> });
const FunnelTab = dynamic(() => import('./FunnelTab'), { loading: () => <Spin /> });

const { Title } = Typography;
const OVERVIEW_INTERVAL = 120_000;

interface OverviewData {
    pageViews: number;
    uniqueVisitors: number;
    sessions: number;
    bounceRate: number;
    avgDuration: number;
}

interface StatsData {
    overview: OverviewData;
    dailyStats: DailyStat[];
    topPages: { path: string; views: number; uniqueVisitors: number; avgDuration: number }[];
    topReferrers: { referrer: string; count: number; uniqueVisitors: number }[];
    devices: { device: string | null; count: number; percentage: number }[];
    browsers: { browser: string | null; count: number; percentage: number }[];
    countries: { country: string; count: number; percentage: number }[];
    trafficSources: { source: string | null; count: number; percentage: number }[];
}

export default function AnalyticsPage() {
    const [range, setRange] = useState(DEFAULT_RANGE);
    const [stats, setStats] = useState<StatsData | null>(null);
    const [loading, setLoading] = useState(true);
    const [overviewError, setOverviewError] = useState(false);
    const [activeTab, setActiveTab] = useState('overview');
    const [realtimeRevision, setRealtimeRevision] = useState(0);
    const [funnelList, setFunnelList] = useState<FunnelList | null>(null);
    const overviewRequest = useRef<AbortController | null>(null);
    const overviewCache = useRef(new Map<string, { data: StatsData; timestamp: number }>());
    const eventSummaryCache = useRef<EventSummaryCache>(new Map());
    const funnelAnalysisCache = useRef<FunnelAnalysisCache>(new Map());

    const fetchStats = useCallback(async (showLoading: boolean, refresh = false) => {
        if (overviewRequest.current) return;
        const controller = new AbortController();
        overviewRequest.current = controller;
        if (showLoading) setLoading(true);
        setOverviewError(false);
        try {
            const res = await fetch(`${overviewUrl(range)}${refresh ? '&refresh=1' : ''}`, { signal: controller.signal });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data: StatsData = await res.json();
            if (!controller.signal.aborted) {
                overviewCache.current.set(range, { data, timestamp: Date.now() });
                setStats(data);
            }
        } catch (error) {
            if (!controller.signal.aborted) setOverviewError(true);
        } finally {
            if (overviewRequest.current === controller) {
                overviewRequest.current = null;
                setLoading(false);
            }
        }
    }, [range]);

    useEffect(() => {
        if (activeTab !== 'overview') return;

        let active = true;
        const cached = overviewCache.current.get(range);
        setStats(cached?.data ?? null);
        setOverviewError(false);
        if (cached) {
            setLoading(false);
        }
        queueMicrotask(() => {
            if (active && (!cached || Date.now() - cached.timestamp >= OVERVIEW_INTERVAL)) {
                void fetchStats(!cached);
            }
        });
        const refreshIfStale = () => {
            const lastFetched = overviewCache.current.get(range)?.timestamp ?? 0;
            if (!document.hidden && Date.now() - lastFetched >= OVERVIEW_INTERVAL) void fetchStats(false);
        };
        const interval = setInterval(() => {
            if (!document.hidden) void fetchStats(false);
        }, OVERVIEW_INTERVAL);
        document.addEventListener('visibilitychange', refreshIfStale);
        return () => {
            active = false;
            clearInterval(interval);
            document.removeEventListener('visibilitychange', refreshIfStale);
            overviewRequest.current?.abort();
            overviewRequest.current = null;
        };
    }, [activeTab, fetchStats, range]);

    const formatDuration = (seconds: number) => {
        if (seconds < 60) return `${seconds}秒`;
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}分${secs}秒`;
    };

    const trafficSourceLabels: Record<string, string> = {
        direct: '直接访问',
        search: '搜索引擎',
        social: '社交媒体',
        referral: '外部链接',
        email: '邮件',
        paid: '付费广告',
        other: '其他',
    };

    const tabItems = [
        { key: 'overview', label: '概览' },
        { key: 'events', label: '事件' },
        { key: 'funnel', label: '漏斗' },
    ];

    return (
        <div className="min-w-0">
            <div className="admin-page-heading">
                <div className="flex items-center gap-4">
                    <Title level={2} style={{ margin: 0 }}>数据分析</Title>
                    <RealtimeVisitors revision={realtimeRevision} />
                </div>
                <Space>
                    <Select
                        aria-label="统计时间范围"
                        value={range}
                        onChange={setRange}
                        style={{ width: 120 }}
                        options={[
                            { value: '7d', label: '最近7天' },
                            { value: '30d', label: '最近30天' },
                            { value: '90d', label: '最近90天' },
                        ]}
                    />
                    <Button
                        icon={<ReloadOutlined spin={activeTab === 'overview' && loading} />}
                        onClick={() => {
                            if (activeTab === 'overview') void fetchStats(true, true);
                            if (activeTab === 'events') eventSummaryCache.current.delete(range);
                            if (activeTab === 'funnel') {
                                setFunnelList(null);
                                funnelAnalysisCache.current.clear();
                            }
                            setRealtimeRevision(revision => revision + 1);
                        }}
                    >
                        刷新
                    </Button>
                </Space>
            </div>

            <Tabs
                activeKey={activeTab}
                onChange={setActiveTab}
                items={tabItems}
                className="mb-6"
            />

            {activeTab === 'overview' && overviewError && <Alert className="mb-4" type="error" showIcon message="无法刷新数据概览" action={<Button onClick={() => fetchStats(true, true)}>重试</Button>} />}
            <Spin spinning={activeTab === 'overview' && loading}>
                {activeTab === 'overview' && stats && (
                    <>
                        {/* 核心指标 */}
                        <Row gutter={[16, 16]} className="mb-6">
                            <Col xs={12} sm={12} md={8} lg={4}>
                                <Card>
                                    <Statistic
                                        title="页面浏览量"
                                        value={stats.overview.pageViews}
                                        prefix={<EyeOutlined />}
                                    />
                                </Card>
                            </Col>
                            <Col xs={12} sm={12} md={8} lg={4}>
                                <Card>
                                    <Statistic
                                        title="独立访客"
                                        value={stats.overview.uniqueVisitors}
                                        prefix={<UserOutlined />}
                                    />
                                </Card>
                            </Col>
                            <Col xs={12} sm={12} md={8} lg={4}>
                                <Card>
                                    <Statistic
                                        title="会话数"
                                        value={stats.overview.sessions}
                                    />
                                </Card>
                            </Col>
                            <Col xs={12} sm={12} md={12} lg={6}>
                                <Card>
                                    <Statistic
                                        title="跳出率"
                                        value={stats.overview.bounceRate}
                                        suffix="%"
                                        prefix={<RiseOutlined />}
                                        valueStyle={{ color: stats.overview.bounceRate > 70 ? '#cf1322' : undefined }}
                                    />
                                </Card>
                            </Col>
                            <Col xs={12} sm={12} md={12} lg={6}>
                                <Card>
                                    <Statistic
                                        title="平均停留"
                                        value={formatDuration(stats.overview.avgDuration)}
                                        prefix={<ClockCircleOutlined />}
                                    />
                                </Card>
                            </Col>
                        </Row>

                        {/* 趋势图 */}
                        <Card title="访问趋势" className="mb-6">
                            <DeferredChart height={stats.dailyStats.length ? 270 : 96}>
                                <TrafficTrendChart data={stats.dailyStats} />
                            </DeferredChart>
                        </Card>

                        <Row gutter={[16, 16]}>
                            {/* 热门页面 */}
                            <Col xs={24} lg={12}>
                                <Card title="热门页面" size="small">
                                    <TopPagesTable pages={stats.topPages} />
                                </Card>
                            </Col>

                            {/* 流量来源 */}
                            <Col xs={24} lg={12}>
                                <Card title="流量来源" size="small">
                                    <PercentageChart label="流量来源" rows={stats.trafficSources.map(source => ({
                                        label: source.source ? trafficSourceLabels[source.source] || source.source : '未知来源', value: source.percentage,
                                        note: `${source.count.toLocaleString('zh-CN')} 次访问`,
                                    }))} />
                                </Card>
                            </Col>

                            {/* 设备分布 */}
                            <Col xs={24} sm={12} xl={6}>
                                <Card title="设备分布" size="small">
                                    <PercentageChart label="设备分布" rows={stats.devices.map(source => ({
                                        label: source.device || '未知设备', value: source.percentage,
                                        note: `${source.count.toLocaleString('zh-CN')} 次访问`,
                                    }))} />
                                </Card>
                            </Col>

                            {/* 浏览器分布 */}
                            <Col xs={24} sm={12} xl={6}>
                                <Card title="浏览器分布" size="small">
                                    <PercentageChart label="浏览器分布" rows={stats.browsers.map(source => ({
                                        label: source.browser || '未知浏览器', value: source.percentage,
                                        note: `${source.count.toLocaleString('zh-CN')} 次访问`,
                                    }))} />
                                </Card>
                            </Col>

                            {/* 地区分布 */}
                            <Col xs={24} sm={12} xl={6}>
                                <Card title="地区分布" size="small">
                                    <PercentageChart label="地区分布" rows={stats.countries.map(source => ({
                                        label: source.country, value: source.percentage,
                                        note: `${source.count.toLocaleString('zh-CN')} 次访问`,
                                    }))} />
                                </Card>
                            </Col>

                            {/* 来源网站 */}
                            <Col xs={24} sm={12} xl={6}>
                                <Card title="来源网站" size="small">
                                    {stats.topReferrers.length > 0 ? (
                                        <div className="space-y-2">
                                            {stats.topReferrers.slice(0, 5).map((ref, i) => (
                                                <div key={i} className="flex justify-between text-sm">
                                                    <span className="truncate flex-1 mr-2">{ref.referrer}</span>
                                                    <span className="text-gray-500">{ref.count}</span>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <Empty description="暂无数据" />
                                    )}
                                </Card>
                            </Col>
                        </Row>
                    </>
                )}

                {activeTab === 'events' && <EventsTab range={range} cache={eventSummaryCache.current} revision={realtimeRevision} />}
                {activeTab === 'funnel' && <FunnelTab range={range} list={funnelList} setList={setFunnelList} revision={realtimeRevision} cache={funnelAnalysisCache.current} />}
            </Spin>
        </div>
    );
}

function TopPagesTable({ pages }: { pages: StatsData['topPages'] }) {
    return (
        <div className="overflow-hidden rounded-[var(--admin-surface-radius)] border border-border">
            <table aria-label="热门页面" className="w-full table-fixed text-sm">
                <thead className="border-b border-[var(--admin-chrome-border)] bg-[#f8f8f9] text-[13px] text-muted-foreground">
                    <tr>
                        <th scope="col" className="p-2 text-left font-semibold">页面</th>
                        <th scope="col" className="w-[70px] p-2 text-right font-semibold">浏览</th>
                        <th scope="col" className="w-[70px] p-2 text-right font-semibold">访客</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-[var(--admin-chrome-border)]">
                    {pages.map(({ path, views, uniqueVisitors }) => (
                        <tr key={path} className="hover:bg-[#f6f6f7]">
                            <td title={path} className="truncate p-2">{path}</td>
                            <td className="p-2 text-right">{views}</td>
                            <td className="p-2 text-right">{uniqueVisitors}</td>
                        </tr>
                    ))}
                    {pages.length === 0 && (
                        <tr><td colSpan={3}><Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无数据" /></td></tr>
                    )}
                </tbody>
            </table>
        </div>
    );
}

function RealtimeVisitors({ revision }: { revision: number }) {
    const [onlineVisitors, setOnlineVisitors] = useState(0);

    useEffect(() => {
        const controller = new AbortController();
        let requesting = false;
        const fetchRealtime = async () => {
            if (controller.signal.aborted || document.hidden || requesting) return;
            requesting = true;
            try {
                const res = await fetch('/api/analytics/stats?view=realtime', { signal: controller.signal });
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const { count } = await res.json();
                if (!controller.signal.aborted) setOnlineVisitors(count);
            } catch (error) {
                if (!controller.signal.aborted) console.error('Failed to fetch realtime count:', error);
            } finally {
                requesting = false;
            }
        };

        queueMicrotask(() => void fetchRealtime());
        const interval = setInterval(fetchRealtime, 30_000);
        return () => {
            clearInterval(interval);
            controller.abort();
        };
    }, [revision]);

    return (
        <Tag color="success" icon={<span className="mr-1 inline-block h-2 w-2 rounded-full bg-emerald-600" />}>
            {onlineVisitors} 人在线
        </Tag>
    );
}
