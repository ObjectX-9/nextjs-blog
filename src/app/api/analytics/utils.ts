import { isIP } from "node:net";

// 解析 User-Agent
export function parseUserAgent(ua: string): {
    device: 'desktop' | 'mobile' | 'tablet';
    browser: string;
    browserVersion?: string;
    os: string;
    osVersion?: string;
} {
    // 设备检测
    let device: 'desktop' | 'mobile' | 'tablet' = 'desktop';
    if (/iPad|Android(?!.*Mobile)|Tablet/i.test(ua)) {
        device = 'tablet';
    } else if (/Mobile|iPhone|iPod|Android|webOS|BlackBerry|IEMobile|Opera Mini/i.test(ua)) {
        device = 'mobile';
    }

    const result = {
        device,
        browser: 'Unknown',
        browserVersion: undefined as string | undefined,
        os: 'Unknown',
        osVersion: undefined as string | undefined,
    };

    // 浏览器检测
    const browserPatterns = [
        { name: 'Edge', pattern: /Edg(?:e|A|iOS)?\/(\d+[\.\d]*)/ },
        { name: 'Chrome', pattern: /Chrome\/(\d+[\.\d]*)/ },
        { name: 'Firefox', pattern: /Firefox\/(\d+[\.\d]*)/ },
        { name: 'Safari', pattern: /Version\/(\d+[\.\d]*).*Safari/ },
        { name: 'Opera', pattern: /OPR\/(\d+[\.\d]*)/ },
        { name: 'IE', pattern: /MSIE (\d+[\.\d]*)|Trident.*rv:(\d+[\.\d]*)/ },
    ];

    for (const { name, pattern } of browserPatterns) {
        const match = ua.match(pattern);
        if (match) {
            result.browser = name;
            result.browserVersion = match[1] || match[2];
            break;
        }
    }

    // 操作系统检测
    const osPatterns = [
        { name: 'Windows', pattern: /Windows NT (\d+[\.\d]*)/ },
        { name: 'macOS', pattern: /Mac OS X (\d+[_\.\d]*)/ },
        { name: 'iOS', pattern: /iPhone OS (\d+[_\.\d]*)|iPad.*OS (\d+[_\.\d]*)/ },
        { name: 'Android', pattern: /Android (\d+[\.\d]*)/ },
        { name: 'Linux', pattern: /Linux/ },
    ];

    for (const { name, pattern } of osPatterns) {
        const match = ua.match(pattern);
        if (match) {
            result.os = name;
            result.osVersion = (match[1] || match[2])?.replace(/_/g, '.');
            break;
        }
    }

    return result;
}

// 判断流量来源
export function getTrafficSource(
    referrer?: string,
    utmSource?: string,
    utmMedium?: string
): 'direct' | 'search' | 'social' | 'referral' | 'email' | 'paid' | 'other' {
    // UTM 参数优先
    if (utmMedium) {
        const medium = utmMedium.toLowerCase();
        if (medium === 'cpc' || medium === 'ppc' || medium === 'paid') return 'paid';
        if (medium === 'email') return 'email';
        if (medium === 'social') return 'social';
    }

    if (!referrer || referrer === '') return 'direct';

    try {
        const url = new URL(referrer);
        const hostname = url.hostname.toLowerCase();

        // 搜索引擎
        const searchEngines = [
            'google', 'bing', 'yahoo', 'baidu', 'sogou', 'so.com',
            'duckduckgo', 'yandex', 'ecosia', 'ask.com'
        ];
        if (searchEngines.some(se => hostname.includes(se))) return 'search';

        // 社交媒体
        const socialNetworks = [
            'facebook', 'twitter', 'x.com', 'instagram', 'linkedin',
            'pinterest', 'reddit', 'tiktok', 'youtube', 'weibo',
            'wechat', 'qq.com', 'zhihu', 'douyin', 'bilibili'
        ];
        if (socialNetworks.some(sn => hostname.includes(sn))) return 'social';

        return 'referral';
    } catch {
        return 'other';
    }
}

type GeoLocation = { country: string; city: string };
const pendingGeoLookups = new Map<string, Promise<GeoLocation>>();
const cachedGeoLookups = new Map<string, { location: GeoLocation; expiresAt: number }>();
const GEO_CACHE_LIMIT = 256;
const GEO_CACHE_TTL = 10 * 60_000;
const GEO_FAILURE_TTL = 30_000;
const unknownLocation = { country: 'Unknown', city: 'Unknown' };

async function lookupGeo(ip: string): Promise<GeoLocation> {
    try {
        const response = await fetch(`http://ip-api.com/json/${encodeURIComponent(ip)}?fields=country,city`, {
            next: { revalidate: 86400 },
            signal: AbortSignal.timeout(2000),
        });

        if (response.ok) {
            const data = await response.json();
            return {
                country: data.country || 'Unknown',
                city: data.city || 'Unknown',
            };
        }
    } catch (error) {
        if (!(error instanceof Error && error.name === 'TimeoutError')) {
            console.error('Geo lookup error:', error);
        }
    }

    return unknownLocation;
}

export async function getGeoFromIP(rawIP: string): Promise<GeoLocation> {
    const ip = rawIP.trim().replace(/^::ffff:(?=\d+\.)/i, '');
    if (ip === 'unknown' || ip === '::' || ip === '::1'
        || /^(?:0\.|10\.|127\.|169\.254\.|172\.(?:1[6-9]|2\d|3[01])\.|192\.168\.)/.test(ip)
        || (isIP(ip) === 6 && /^(?:fc|fd|fe[89ab])/i.test(ip))) {
        return { country: 'Local', city: 'Local' };
    }
    if (!isIP(ip)) return unknownLocation;

    const cached = cachedGeoLookups.get(ip);
    if (cached) {
        cachedGeoLookups.delete(ip);
        if (cached.expiresAt > Date.now()) {
            cachedGeoLookups.set(ip, cached);
            return cached.location;
        }
    }

    const pending = pendingGeoLookups.get(ip);
    if (pending) return pending;

    const lookup = lookupGeo(ip).then((location) => {
        const hasLocation = location.country !== unknownLocation.country || location.city !== unknownLocation.city;
        const ttl = hasLocation ? GEO_CACHE_TTL : GEO_FAILURE_TTL;
        cachedGeoLookups.set(ip, { location, expiresAt: Date.now() + ttl });
        if (cachedGeoLookups.size > GEO_CACHE_LIMIT) {
            const oldest = cachedGeoLookups.keys().next().value;
            if (oldest !== undefined) cachedGeoLookups.delete(oldest);
        }
        return location;
    }).finally(() => pendingGeoLookups.delete(ip));
    pendingGeoLookups.set(ip, lookup);
    return lookup;
}
