"use client";

import RecordListSkeleton from "@/components/RecordListSkeleton";
import { TravelRecordCard } from "./components/TravelRecordCard";
import { ITravelRecord } from "@/app/model/travel";
import { travelBusiness } from "@/app/business/travel";
import { useState, useEffect } from 'react';
import PageHeader from "@/components/PageHeader";

export default function Travel() {
    const [travelRecords, setTravelRecords] = useState<ITravelRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        const fetchTravelRecords = async () => {
            try {
                const records = await travelBusiness.getTravelRecords(undefined, signal);
                if (!signal.aborted) setTravelRecords(records);
            } catch (err) {
                if (!signal.aborted) setError(err instanceof Error ? err.message : '获取旅行记录失败');
            } finally {
                if (!signal.aborted) setLoading(false);
            }
        };

        queueMicrotask(() => {
            if (!signal.aborted) void fetchTravelRecords();
        });
        return () => controller.abort();
    }, []);

    // Group records by year-month
    const recordsByMonth = travelRecords.reduce((acc, record) => {
        const date = new Date(record.date);
        const yearMonth = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        if (!acc[yearMonth]) {
            acc[yearMonth] = [];
        }
        acc[yearMonth].push(record);
        return acc;
    }, {} as Record<string, ITravelRecord[]>);

    // Sort months in descending order
    const months = Object.keys(recordsByMonth).sort((a, b) => b.localeCompare(a));

    if (loading) {
        return <RecordListSkeleton title="旅行记录" description="记录旅行的美好时光，分享沿途的精彩瞬间" travel />;
    }

    if (error) {
        return (
            <main className="flex-1 h-dvh overflow-hidden">
                <div className="h-full overflow-y-auto custom-scrollbar-thin px-4 sm:px-4 py-8 sm:py-16">
                    <div className="w-full max-w-4xl mx-auto">
                        <p role="alert" className="text-sm text-gray-600">旅行记录暂时无法加载，请稍后刷新重试。</p>
                    </div>
                </div>
            </main>
        );
    }

    return (
        <main className="flex-1 h-dvh overflow-hidden">
            <div className="h-full overflow-y-auto custom-scrollbar-thin px-4 sm:px-4 py-8 sm:py-16">
                <div className="w-full max-w-4xl mx-auto">
                    <PageHeader
                        title="旅行记录"
                        description="记录旅行的美好时光，分享沿途的精彩瞬间"
                    />
                    {months.map((month) => {
                        const [year, monthNum] = month.split('-');
                        const monthName = new Date(parseInt(year), parseInt(monthNum) - 1).toLocaleDateString('zh-CN', {
                            year: 'numeric',
                            month: 'long'
                        });

                        return (
                            <div key={month} className="relative mb-8">
                                <div className="text-xl sm:text-2xl font-medium mb-6 sm:mb-8 text-gray-800">
                                    {monthName}
                                </div>
                                <div className="space-y-6">
                                    {recordsByMonth[month]
                                        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                                        .map((record, index) => (
                                            <TravelRecordCard
                                                key={record._id || `${record.date}-${index}`}
                                                record={record}
                                            />
                                        ))}
                                </div>
                            </div>
                        );
                    })}

                    {travelRecords.length === 0 && (
                        <div role="status" className="text-center text-gray-500 mt-16">
                            <div aria-hidden="true" className="text-6xl mb-4">✈️</div>
                            <div className="text-lg mb-2">还没有旅行记录</div>
                            <div className="text-sm">开始记录你的旅行足迹吧！</div>
                        </div>
                    )}
                </div>
            </div>
        </main>
    );
} 
