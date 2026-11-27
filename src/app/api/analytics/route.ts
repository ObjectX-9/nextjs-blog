import { NextRequest, NextResponse } from 'next/server';
import type { Db } from 'mongodb';
import { getDb } from '@/lib/mongodb';
import { parseUserAgent, getTrafficSource, getGeoFromIP } from './utils';

export const dynamic = 'force-dynamic';

function updatePageDuration(db: Db, sessionId: string, path: string, duration: number) {
    return db.collection('analytics_pageviews').findOneAndUpdate(
        { sessionId, path },
        { $set: { duration } },
        { sort: { timestamp: -1 }, projection: { _id: 1 } },
    );
}

// 收集页面访问
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { type, data } = body;

        const db = await getDb();
        const ip = request.headers.get('x-forwarded-for')?.split(',')[0] ||
            request.headers.get('x-real-ip') ||
            'unknown';
        const userAgent = request.headers.get('user-agent') || '';

        if (type === 'pageview') {
            const uaInfo = parseUserAgent(userAgent);
            const geoInfo = await getGeoFromIP(ip);
            const trafficSource = getTrafficSource(data.referrer, data.utmSource, data.utmMedium);

            const pageView = {
                sessionId: data.sessionId,
                visitorId: data.visitorId,
                path: data.path,
                title: data.title,
                referrer: data.referrer,
                utmSource: data.utmSource,
                utmMedium: data.utmMedium,
                utmCampaign: data.utmCampaign,
                utmTerm: data.utmTerm,
                utmContent: data.utmContent,
                trafficSource,
                userAgent,
                device: uaInfo.device,
                browser: uaInfo.browser,
                browserVersion: uaInfo.browserVersion,
                os: uaInfo.os,
                osVersion: uaInfo.osVersion,
                screenWidth: data.screenWidth,
                screenHeight: data.screenHeight,
                language: data.language,
                country: geoInfo.country,
                city: geoInfo.city,
                ip,
                timestamp: new Date(),
                createdAt: new Date(),
            };

            await db.collection('analytics_pageviews').insertOne(pageView);

            const previousPage = data.previousPage;
            const updatePreviousDuration = typeof previousPage?.path === 'string'
                && previousPage.path !== pageView.path
                && Number.isFinite(previousPage.duration)
                && previousPage.duration >= 0;
            await Promise.all([
                updateSession(db, pageView),
                updateRealtimeVisitor(db, pageView),
                updatePreviousDuration
                    ? updatePageDuration(db, pageView.sessionId, previousPage.path, previousPage.duration)
                    : undefined,
            ]);

            return NextResponse.json({ success: true });
        }

        if (type === 'event') {
            const customEvent = {
                sessionId: data.sessionId,
                visitorId: data.visitorId,
                eventName: data.eventName,
                eventCategory: data.eventCategory || 'custom',
                path: data.path,
                elementId: data.elementId,
                elementClass: data.elementClass,
                elementText: data.elementText,
                properties: data.properties,
                timestamp: new Date(),
                createdAt: new Date(),
            };

            await db.collection('analytics_events').insertOne(customEvent);

            // 更新会话事件计数
            await db.collection('analytics_sessions').updateOne(
                { sessionId: data.sessionId },
                {
                    $inc: { events: 1 },
                    $set: { lastActiveAt: new Date(), updatedAt: new Date() }
                }
            );

            return NextResponse.json({ success: true });
        }

        if (type === 'duration') {
            await updatePageDuration(db, data.sessionId, data.path, data.duration);

            return NextResponse.json({ success: true });
        }

        if (type === 'heartbeat') {
            // 心跳更新，保持实时在线状态
            await db.collection('analytics_realtime').updateOne(
                { visitorId: data.visitorId },
                {
                    $set: {
                        sessionId: data.sessionId,
                        path: data.path,
                        lastActiveAt: new Date()
                    }
                },
                { upsert: true }
            );

            return NextResponse.json({ success: true });
        }

        return NextResponse.json({ error: 'Invalid type' }, { status: 400 });
    } catch (error) {
        console.error('Analytics error:', error);
        return NextResponse.json({ error: 'Internal error' }, { status: 500 });
    }
}

function updateSession(db: Db, pageView: any) {
    const firstView = { $eq: [{ $type: '$pageViews' }, 'missing'] };
    const initialValue = (field: string, value: unknown) => ({
        $cond: [firstView, { $literal: value ?? null }, `$${field}`],
    });

    return db.collection('analytics_sessions').updateOne(
        { sessionId: pageView.sessionId },
        [{
            $set: {
                visitorId: initialValue('visitorId', pageView.visitorId),
                startTime: initialValue('startTime', pageView.timestamp),
                createdAt: initialValue('createdAt', pageView.timestamp),
                events: initialValue('events', 0),
                entryPage: initialValue('entryPage', pageView.path),
                device: initialValue('device', pageView.device),
                browser: initialValue('browser', pageView.browser),
                os: initialValue('os', pageView.os),
                country: initialValue('country', pageView.country),
                city: initialValue('city', pageView.city),
                trafficSource: initialValue('trafficSource', pageView.trafficSource),
                exitPage: { $literal: pageView.path ?? null },
                pageViews: { $add: [{ $ifNull: ['$pageViews', 0] }, 1] },
                isBounce: firstView,
                lastActiveAt: pageView.timestamp,
                updatedAt: pageView.timestamp,
            },
        }],
        { upsert: true },
    );
}

async function updateRealtimeVisitor(db: any, pageView: any) {
    await db.collection('analytics_realtime').updateOne(
        { visitorId: pageView.visitorId },
        {
            $set: {
                sessionId: pageView.sessionId,
                path: pageView.path,
                device: pageView.device,
                country: pageView.country,
                lastActiveAt: new Date(),
            }
        },
        { upsert: true }
    );
}
