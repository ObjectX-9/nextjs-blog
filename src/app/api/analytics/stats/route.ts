import { NextRequest, NextResponse } from 'next/server';
import type { Db } from 'mongodb';
import { getDb } from '@/lib/mongodb';

export const dynamic = 'force-dynamic';

type TrafficTotals = { pageViews: number; uniqueVisitors: number };
type DateFilter = { timestamp: { $gte: Date; $lte: Date } };
type TrafficOverview = Awaited<ReturnType<typeof getTrafficOverview>>;
const TRAFFIC_TOTALS_TTL = 30_000;
const TRAFFIC_OVERVIEW_TTL = 15_000;
let cachedTrafficTotals: { endTime: number; expiresAt: number; value: TrafficTotals } | undefined;
let pendingTrafficTotals: { endTime: number; request: Promise<TrafficTotals> } | undefined;
const overviewCache = new Map<string, {
    endTime: number;
    expiresAt: number;
    request: Promise<TrafficOverview>;
}>();

// 获取统计数据
export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const view = searchParams.get('view');
        const range = searchParams.get('range') || '7d'; // 7d, 30d, 90d, custom
        const startDate = searchParams.get('start');
        const endDate = searchParams.get('end');

        const db = await getDb();
        if (view === 'realtime') {
            return NextResponse.json({ count: await countRealtimeVisitors(db) });
        }

        // 计算日期范围
        const now = new Date();
        let start: Date;
        let end = new Date(now.setHours(23, 59, 59, 999));

        if (startDate && endDate) {
            start = new Date(startDate);
            end = new Date(endDate);
        } else if (range === 'all') {
            // 获取全部数据，从很早的时间开始
            start = new Date('2020-01-01');
        } else {
            const days = range === '30d' ? 30 : range === '90d' ? 90 : 7;
            start = new Date();
            start.setDate(start.getDate() - days);
            start.setHours(0, 0, 0, 0);
        }

        const dateFilter = {
            timestamp: { $gte: start, $lte: end }
        };

        if (view === 'counts') {
            const [overview, count] = await Promise.all([
                range === 'all' && !startDate && !endDate
                    ? getCachedTrafficTotals(db, dateFilter)
                    : getTrafficTotals(db, dateFilter),
                countRealtimeVisitors(db),
            ]);
            return NextResponse.json({ overview, realtimeCount: { count } });
        }

        const cacheable = view === 'overview' && !startDate && !endDate && ['7d', '30d', '90d'].includes(range);
        const [overview, realtimeCount] = await Promise.all([
            cacheable
                ? getCachedTrafficOverview(db, range, dateFilter, searchParams.get('refresh') === '1')
                : getTrafficOverview(db, dateFilter),
            view === 'overview' ? undefined : getRealtimeVisitors(db),
        ]);

        return NextResponse.json({
            ...overview,
            realtimeCount,
            dateRange: { start, end },
        });
    } catch (error) {
        console.error('Stats error:', error);
        return NextResponse.json({ error: 'Internal error' }, { status: 500 });
    }
}

async function getTrafficOverview(db: Db, dateFilter: DateFilter) {
    const { $gte: start, $lte: end } = dateFilter.timestamp;
    const [overview, dailyTraffic, topPages, topReferrers, breakdowns] = await Promise.all([
        getOverview(db, dateFilter),
        getDailyStats(db, start, end),
        getTopPages(db, dateFilter),
        getTopReferrers(db, dateFilter),
        getTrafficBreakdowns(db, dateFilter),
    ]);

    return {
        overview: { ...overview, pageViews: dailyTraffic.pageViews, avgDuration: dailyTraffic.avgDuration },
        dailyStats: dailyTraffic.days,
        topPages,
        topReferrers,
        ...breakdowns,
    };
}

function getCachedTrafficOverview(db: Db, range: string, dateFilter: DateFilter, refresh: boolean) {
    const endTime = dateFilter.timestamp.$lte.getTime();
    const cached = overviewCache.get(range);
    if (cached?.endTime === endTime && (cached.expiresAt === 0 || (!refresh && cached.expiresAt > Date.now()))) {
        return cached.request;
    }

    const entry = {
        endTime,
        expiresAt: 0,
        request: getTrafficOverview(db, dateFilter).then(result => {
            entry.expiresAt = Date.now() + TRAFFIC_OVERVIEW_TTL;
            return result;
        }).catch(error => {
            if (overviewCache.get(range) === entry) overviewCache.delete(range);
            throw error;
        }),
    };
    overviewCache.set(range, entry);
    return entry.request;
}

function getCachedTrafficTotals(db: Db, dateFilter: { timestamp: { $gte: Date; $lte: Date } }) {
    const endTime = dateFilter.timestamp.$lte.getTime();
    if (cachedTrafficTotals?.endTime === endTime && cachedTrafficTotals.expiresAt > Date.now()) {
        return Promise.resolve(cachedTrafficTotals.value);
    }
    if (pendingTrafficTotals?.endTime === endTime) return pendingTrafficTotals.request;

    const request: Promise<TrafficTotals> = getTrafficTotals(db, dateFilter)
        .then((value) => {
            if (pendingTrafficTotals?.request === request) {
                cachedTrafficTotals = { endTime, value, expiresAt: Date.now() + TRAFFIC_TOTALS_TTL };
            }
            return value;
        })
        .finally(() => {
            if (pendingTrafficTotals?.request === request) pendingTrafficTotals = undefined;
        });
    pendingTrafficTotals = { endTime, request };
    return request;
}

async function getTrafficTotals(db: Db, dateFilter: { timestamp: { $gte: Date; $lte: Date } }): Promise<TrafficTotals> {
    const pageviews = db.collection('analytics_pageviews');
    const [pageViews, uniqueVisitors] = await Promise.all([
        pageviews.countDocuments(dateFilter),
        countUniqueVisitors(db, dateFilter),
    ]);
    return { pageViews, uniqueVisitors };
}

async function countUniqueVisitors(db: Db, dateFilter: { timestamp: { $gte: Date; $lte: Date } }) {
    const [result] = await db.collection('analytics_pageviews').aggregate<{ count: number }>([
        { $match: { ...dateFilter, visitorId: { $exists: true } } },
        {
            $project: {
                _id: 0,
                visitorIds: { $cond: [{ $isArray: '$visitorId' }, '$visitorId', ['$visitorId']] },
            },
        },
        { $unwind: '$visitorIds' },
        { $group: { _id: '$visitorIds' } },
        { $count: 'count' },
    ], { allowDiskUse: true }).toArray();
    return result?.count ?? 0;
}

async function getOverview(db: Db, dateFilter: { timestamp: { $gte: Date; $lte: Date } }) {
    const [uniqueVisitors, bounceResult] = await Promise.all([
        countUniqueVisitors(db, dateFilter),
        // 跳出率
        db.collection('analytics_sessions').aggregate([
            { $match: { startTime: dateFilter.timestamp } },
            {
                $group: {
                    _id: null,
                    total: { $sum: 1 },
                    bounced: { $sum: { $cond: ['$isBounce', 1, 0] } }
                }
            }
        ]).toArray(),
    ]);

    const bounceData = bounceResult[0] || { total: 0, bounced: 0 };
    const bounceRate = bounceData.total > 0
        ? Math.round((bounceData.bounced / bounceData.total) * 100)
        : 0;

    return {
        uniqueVisitors,
        sessions: bounceData.total,
        bounceRate,
    };
}

async function getDailyStats(db: Db, start: Date, end: Date) {
    const hasPositiveDuration = { $and: [{ $isNumber: '$duration' }, { $gt: ['$duration', 0] }] };
    const result = await db.collection('analytics_pageviews').aggregate<{
        date: string;
        pageViews: number;
        uniqueVisitors: number;
        sessions: number;
        durationSum: number;
        durationSamples: number;
    }>([
        {
            $match: {
                timestamp: { $gte: start, $lte: end }
            }
        },
        {
            $group: {
                _id: {
                    $dateToString: { format: '%Y-%m-%d', date: '$timestamp' }
                },
                pageViews: { $sum: 1 },
                visitors: { $addToSet: '$visitorId' },
                sessions: { $addToSet: '$sessionId' },
                durationSum: { $sum: { $cond: [hasPositiveDuration, '$duration', 0] } },
                durationSamples: { $sum: { $cond: [hasPositiveDuration, 1, 0] } },
            }
        },
        {
            $project: {
                date: '$_id',
                pageViews: 1,
                uniqueVisitors: { $size: '$visitors' },
                sessions: { $size: '$sessions' },
                durationSum: 1,
                durationSamples: 1,
            }
        },
        { $sort: { date: 1 } }
    ]).toArray();

    let pageViews = 0;
    let totalDuration = 0;
    let totalSamples = 0;
    const days = result.map(({ durationSum, durationSamples, ...day }) => {
        pageViews += day.pageViews;
        totalDuration += durationSum;
        totalSamples += durationSamples;
        return day;
    });
    return { days, pageViews, avgDuration: totalSamples ? Math.round(totalDuration / totalSamples) : 0 };
}

async function getTopPages(db: any, dateFilter: any, limit = 10) {
    return db.collection('analytics_pageviews').aggregate([
        { $match: dateFilter },
        {
            $group: {
                _id: '$path',
                views: { $sum: 1 },
                visitors: { $addToSet: '$visitorId' },
                avgDuration: { $avg: '$duration' },
            }
        },
        {
            $project: {
                path: '$_id',
                views: 1,
                uniqueVisitors: { $size: '$visitors' },
                avgDuration: { $round: ['$avgDuration', 0] },
            }
        },
        { $sort: { views: -1 } },
        { $limit: limit }
    ]).toArray();
}

async function getTopReferrers(db: any, dateFilter: any, limit = 10) {
    return db.collection('analytics_pageviews').aggregate([
        { $match: { ...dateFilter, referrer: { $exists: true, $ne: '' } } },
        {
            $group: {
                _id: '$referrer',
                count: { $sum: 1 },
                visitors: { $addToSet: '$visitorId' },
            }
        },
        {
            $project: {
                referrer: '$_id',
                count: 1,
                uniqueVisitors: { $size: '$visitors' },
            }
        },
        { $sort: { count: -1 } },
        { $limit: limit }
    ]).toArray();
}

type BreakdownCount = { _id: string | null; count: number };

async function getTrafficBreakdowns(db: Db, dateFilter: { timestamp: { $gte: Date; $lte: Date } }) {
    const groupBy = (field: string) => [
        { $group: { _id: field, count: { $sum: 1 } } },
        { $sort: { count: -1 } },
    ];

    const [result] = await db.collection('analytics_pageviews').aggregate<{
        devices: BreakdownCount[];
        browsers: BreakdownCount[];
        countries: BreakdownCount[];
        trafficSources: BreakdownCount[];
    }>([
        { $match: dateFilter },
        { $project: { _id: 0, device: 1, browser: 1, country: 1, trafficSource: 1 } },
        {
            $facet: {
                devices: groupBy('$device'),
                browsers: [...groupBy('$browser'), { $limit: 10 }],
                countries: [...groupBy('$country'), { $limit: 10 }],
                trafficSources: groupBy('$trafficSource'),
            },
        },
    ]).toArray();

    const withPercentages = (rows: BreakdownCount[] = []) => {
        const total = rows.reduce((sum, row) => sum + row.count, 0);
        return rows.map(({ _id, count }) => ({
            _id,
            count,
            percentage: Math.round((count / total) * 100),
        }));
    };

    return {
        devices: withPercentages(result?.devices).map(({ _id, ...stats }) => ({ device: _id, ...stats })),
        browsers: withPercentages(result?.browsers).map(({ _id, ...stats }) => ({ browser: _id, ...stats })),
        countries: withPercentages(result?.countries).map(({ _id, ...stats }) => ({ country: _id || 'Unknown', ...stats })),
        trafficSources: withPercentages(result?.trafficSources).map(({ _id, ...stats }) => ({ source: _id, ...stats })),
    };
}

function getRealtimeFilter() {
    // 5分钟内活跃的访客视为在线
    return { lastActiveAt: { $gte: new Date(Date.now() - 5 * 60 * 1000) } };
}

async function countRealtimeVisitors(db: any) {
    return db.collection('analytics_realtime').countDocuments(getRealtimeFilter());
}

async function getRealtimeVisitors(db: any) {
    const result = await db.collection('analytics_realtime').aggregate([
        { $match: getRealtimeFilter() },
        {
            $group: {
                _id: null,
                count: { $sum: 1 },
                visitors: { $push: { path: '$path', device: '$device', country: '$country' } }
            }
        }
    ]).toArray();

    return {
        count: result[0]?.count || 0,
        visitors: result[0]?.visitors || [],
    };
}
