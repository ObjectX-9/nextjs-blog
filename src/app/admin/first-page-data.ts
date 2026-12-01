import type { MouseEvent } from 'react';

export const articleFirstPage = { page: 1, limit: 10, sortBy: 'order' as const };
export const photoPageSize = 20;
export const defaultAdminPageSize = 12;
export const friendPageSize = 20;
export const workspacePageSize = 20;
export const defaultAnalyticsRange = '7d';
export const analyticsOverviewUrl = (range: string) => `/api/analytics/stats?range=${range}&view=overview`;
export const adminFriendsListUrl = (page: number, limit: number) => `/api/friends?view=admin-list&page=${page}&limit=${limit}`;

type FirstPageRequest = {
  href: string;
  crossOrigin: 'anonymous' | 'use-credentials';
};

const photoQuery = new URLSearchParams({ view: 'table', page: '1', limit: String(photoPageSize) });
const defaultListQuery = `page=1&limit=${defaultAdminPageSize}`;
const usesSameOriginApi = process.env.NODE_ENV === 'development' || !process.env.NEXT_PUBLIC_API_URL;

const requestsByPath: Partial<Record<string, readonly FirstPageRequest[]>> = {
  '/admin/bookmarks': [{ href: '/api/bookmarks?view=table&page=1', crossOrigin: 'use-credentials' }],
  '/admin/photos': [{ href: `/api/photos?${photoQuery}`, crossOrigin: 'use-credentials' }],
  '/admin/analytics': [{ href: analyticsOverviewUrl(defaultAnalyticsRange), crossOrigin: 'anonymous' }],
  '/admin/fitness': [{ href: `/api/fitness?${defaultListQuery}`, crossOrigin: 'use-credentials' }],
  '/admin/travel': [{ href: `/api/travel?${defaultListQuery}`, crossOrigin: 'use-credentials' }],
  '/admin/timelines': [{ href: `/api/timelines?${defaultListQuery}`, crossOrigin: 'use-credentials' }],
  '/admin/inspirations': [{ href: `/api/inspirations?view=admin-card&${defaultListQuery}`, crossOrigin: 'use-credentials' }],
  '/admin/friends': [{ href: adminFriendsListUrl(1, friendPageSize), crossOrigin: 'anonymous' }],
  '/admin/workspaces': [{ href: `/api/workspaces?page=1&limit=${workspacePageSize}`, crossOrigin: 'use-credentials' }],
};

const noRequests: readonly FirstPageRequest[] = [];

export function getAdminFirstPageRequests(pathname: string): readonly FirstPageRequest[] {
  const requests = requestsByPath[pathname];
  if (requests) return usesSameOriginApi ? requests : requests.filter(({ crossOrigin }) => crossOrigin === 'anonymous');

  const articleId = usesSameOriginApi ? /^\/admin\/articles\/edit\/([\da-f]{24})$/i.exec(pathname)?.[1] : undefined;
  return articleId ? [
    { href: `/api/articles?id=${articleId}&view=editor-metadata`, crossOrigin: 'use-credentials' },
    { href: '/api/articles/categories?view=options', crossOrigin: 'use-credentials' },
  ] : noRequests;
}

export function preloadAdminFirstPage(pathname: string) {
  for (const { href, crossOrigin } of getAdminFirstPageRequests(pathname)) {
    if (document.head.querySelector(`link[rel="preload"][as="fetch"][href="${href}"]`)) continue;

    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'fetch';
    link.crossOrigin = crossOrigin;
    link.href = href;
    const removeHint = () => link.remove();
    link.addEventListener('load', removeHint, { once: true });
    link.addEventListener('error', removeHint, { once: true });
    document.head.append(link);
  }
}

export function preloadAdminLink(event: MouseEvent<HTMLAnchorElement>) {
  const link = event.currentTarget;
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (link.origin === window.location.origin && (!link.target || link.target === '_self')) preloadAdminFirstPage(link.pathname);
}
