'use client';

import { useEffect } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { analytics, trackPageView } from '@/lib/analytics';

const campaignParams = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];

export function AnalyticsProvider() {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const enabled = !pathname?.startsWith('/admin');
    const campaign = JSON.stringify(campaignParams.map((param) => searchParams?.get(param)));

    // 初始化（后台页面不初始化）
    useEffect(() => {
        if (!enabled) return;

        analytics.init();

        return () => {
            analytics.destroy();
        };
    }, [enabled]);

    // 站内筛选或分页参数变化不计为新的页面访问。
    useEffect(() => {
        if (!enabled) return;

        trackPageView(pathname);
    }, [enabled, pathname, campaign]);

    return null;
}
