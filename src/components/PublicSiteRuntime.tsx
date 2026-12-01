'use client';

import { Suspense } from 'react';
import { AnalyticsProvider } from './AnalyticsProvider';
import GoogleTagManagerBody from './GoogleTagManagerBody';
import GoogleTagManagerHead from './GoogleTagManagerHead';
import SiteProvider from './providers/SiteProvider';

export default function PublicSiteRuntime() {
  return (
    <SiteProvider>
      <GoogleTagManagerHead />
      <GoogleTagManagerBody />
      <Suspense fallback={null}>
        <AnalyticsProvider />
      </Suspense>
    </SiteProvider>
  );
}
