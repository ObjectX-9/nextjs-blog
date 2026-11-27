import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/mongodb';
import { ObjectId, type Db } from 'mongodb';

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
            const funnel = await db.collection('analytics_funnels').findOne({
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

async function analyzeFunnel(db: Db, funnel: any, startDate: Date) {
    const steps: FunnelStep[] = funnel.steps;
    const results: { name: string; eventName: string; count: number; conversionRate: number; overallRate: number }[] = [];
    const events = db.collection('analytics_events');
    const batchSize = 4;
    let previousVisitors: Set<unknown> | null = null;

    for (let offset = 0; offset < steps.length; offset += batchSize) {
        const batch = steps.slice(offset, offset + batchSize);
        const visitorsByStep = await Promise.all(batch.map((step) => {
            const filter: Record<string, unknown> = {
                timestamp: { $gte: startDate },
                eventName: step.eventName,
            };
            if (step.eventCategory) filter.eventCategory = step.eventCategory;
            for (const [key, value] of Object.entries(step.properties ?? {})) {
                filter[`properties.${key}`] = value;
            }
            return events.distinct('visitorId', filter);
        }));

        for (const [index, step] of batch.entries()) {
            const visitors = visitorsByStep[index];
            const preceding: Set<unknown> | null = previousVisitors;
            previousVisitors = new Set(preceding ? visitors.filter((visitor) => preceding.has(visitor)) : visitors);
            const count = previousVisitors.size;
            const firstStepCount = results[0]?.count || count;
            const prevStepCount = results.at(-1)?.count || count;

            results.push({
                name: step.name,
                eventName: step.eventName,
                count,
                conversionRate: offset === 0 && index === 0 ? 100 : Math.round((count / prevStepCount) * 100),
                overallRate: Math.round((count / firstStepCount) * 100),
            });
        }
    }

    const totalConversionRate = results.length > 0
        ? results[results.length - 1].overallRate
        : 0;

    return {
        funnel: {
            _id: funnel._id,
            name: funnel.name,
            steps: funnel.steps,
        },
        dateRange: { start: startDate, end: new Date() },
        steps: results,
        totalConversionRate,
    };
}
