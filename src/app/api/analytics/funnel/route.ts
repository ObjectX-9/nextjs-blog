import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/mongodb';
import { ObjectId, type Collection, type Db } from 'mongodb';

export const dynamic = 'force-dynamic';

// 获取漏斗列表或分析结果
export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const funnelId = searchParams.get('id');
        const range = searchParams.get('range') || '7d';

        const db = await getDb();

        if (funnelId) {
            // 获取漏斗分析结果
            const funnel = await db.collection<{ name: string; steps: FunnelStep[] }>('analytics_funnels').findOne({
                _id: new ObjectId(funnelId)
            });

            if (!funnel) {
                return NextResponse.json({ error: 'Funnel not found' }, { status: 404 });
            }

            const days = range === '30d' ? 30 : range === '90d' ? 90 : 7;
            const start = new Date();
            start.setDate(start.getDate() - days);

            const analysis = await analyzeFunnel(db, funnel, start);

            return NextResponse.json(analysis);
        }

        // 获取漏斗列表
        const funnels = await db.collection('analytics_funnels')
            .find({})
            .sort({ createdAt: -1 })
            .toArray();

        return NextResponse.json(funnels);
    } catch (error) {
        console.error('Funnel error:', error);
        return NextResponse.json({ error: 'Internal error' }, { status: 500 });
    }
}

// 创建漏斗
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { name, steps } = body;

        if (!name || !steps || steps.length < 2) {
            return NextResponse.json(
                { error: 'Name and at least 2 steps required' },
                { status: 400 }
            );
        }

        const db = await getDb();

        const funnel = {
            name,
            steps,
            createdAt: new Date(),
            updatedAt: new Date(),
        };

        const result = await db.collection('analytics_funnels').insertOne(funnel);

        return NextResponse.json({
            success: true,
            id: result.insertedId
        });
    } catch (error) {
        console.error('Create funnel error:', error);
        return NextResponse.json({ error: 'Internal error' }, { status: 500 });
    }
}

// 删除漏斗
export async function DELETE(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const funnelId = searchParams.get('id');

        if (!funnelId) {
            return NextResponse.json({ error: 'Funnel ID required' }, { status: 400 });
        }

        const db = await getDb();

        await db.collection('analytics_funnels').deleteOne({
            _id: new ObjectId(funnelId)
        });

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Delete funnel error:', error);
        return NextResponse.json({ error: 'Internal error' }, { status: 500 });
    }
}

interface FunnelStep {
    name: string;
    eventName: string;
    eventCategory?: string;
    properties?: Record<string, unknown>;
}

async function countByEventNames(events: Collection, names: string[], startDate: Date) {
    const eventName = { $in: [...new Set(names)] };
    // Count each visitor by the length of the matching funnel prefix.
    const prefixes = await events.aggregate<{ _id: number; count: number }>([
        { $match: { timestamp: { $gte: startDate }, eventName, visitorId: { $exists: true } } },
        { $project: { _id: 0, eventName: 1, visitorId: 1 } },
        { $unwind: '$eventName' },
        { $match: { eventName } },
        { $unwind: { path: '$visitorId', preserveNullAndEmptyArrays: true } },
        { $match: { visitorId: { $exists: true } } },
        { $group: { _id: '$visitorId', names: { $addToSet: '$eventName' } } },
        { $project: {
            matched: { $map: {
                input: { $literal: names },
                as: 'step',
                in: { $in: ['$$step', '$names'] },
            } },
        } },
        { $group: { _id: { $indexOfArray: ['$matched', false] }, count: { $sum: 1 } } },
    ], { allowDiskUse: true }).toArray();

    const countsByPrefix = new Map(prefixes.map(({ _id, count }) => [_id, count]));
    const counts = new Array<number>(names.length);
    let total = countsByPrefix.get(-1) ?? 0;
    for (let index = names.length - 1; index >= 0; index--) {
        total += countsByPrefix.get(index + 1) ?? 0;
        counts[index] = total;
    }
    return counts;
}

async function countStepsWithFilters(events: Collection, steps: FunnelStep[], startDate: Date) {
    const batchSize = 4;
    const counts = new Array<number>(steps.length).fill(0);
    let previousVisitors: Set<unknown> | undefined;

    for (let offset = 0; offset < steps.length; offset += batchSize) {
        if (previousVisitors?.size === 0) break;
        const batch = steps.slice(offset, offset + batchSize);
        const distinctQueries = new Map<string, Promise<unknown[]>>();
        const visitorsByStep = await Promise.all(batch.map((step) => {
            const filter: Record<string, unknown> = {
                timestamp: { $gte: startDate },
                eventName: step.eventName,
            };
            if (step.eventCategory) filter.eventCategory = step.eventCategory;
            for (const [key, value] of Object.entries(step.properties ?? {})) {
                filter[`properties.${key}`] = value;
            }
            const key = JSON.stringify(filter);
            const pending = distinctQueries.get(key);
            if (pending) return pending;
            const query = events.distinct('visitorId', filter);
            distinctQueries.set(key, query);
            return query;
        }));

        for (const [index, visitors] of visitorsByStep.entries()) {
            const previous = previousVisitors;
            previousVisitors = new Set(previous ? visitors.filter(visitor => previous.has(visitor)) : visitors);
            counts[offset + index] = previousVisitors.size;
        }
    }
    return counts;
}

async function analyzeFunnel(db: Db, funnel: { _id: ObjectId; name: string; steps: FunnelStep[] }, startDate: Date) {
    const { steps } = funnel;
    const events = db.collection('analytics_events');
    const simpleSteps = steps.every(step => typeof step.eventName === 'string' && !step.eventCategory && !Object.keys(step.properties ?? {}).length);
    const counts = steps.length && simpleSteps
        ? await countByEventNames(events, steps.map(step => step.eventName), startDate)
        : await countStepsWithFilters(events, steps, startDate);
    const first = counts[0] ?? 0;
    const results = steps.map(({ name, eventName }, index) => {
        const count = counts[index];
        const previous = counts[index - 1] ?? 0;
        return {
            name,
            eventName,
            count,
            conversionRate: index === 0 ? 100 : previous ? Math.round(count * 100 / previous) : 0,
            overallRate: first ? Math.round(count * 100 / first) : 0,
        };
    });

    return {
        funnel: {
            _id: funnel._id,
            name: funnel.name,
            steps: funnel.steps,
        },
        dateRange: { start: startDate, end: new Date() },
        steps: results,
        totalConversionRate: results.at(-1)?.overallRate ?? 0,
    };
}
