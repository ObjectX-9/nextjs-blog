'use client';

import { useSiteStore } from '@/store/site';

export default function GoogleTagManagerBody() {
  const tagId = useSiteStore((state) => state.site?.isOpenGtm ? state.site.googleTagManagerId : undefined);

  if (!tagId) return null;

  return (
    <noscript
      dangerouslySetInnerHTML={{
        __html: `
          <iframe
            src="https://www.googletagmanager.com/ns.html?id=${tagId}"
            height="0"
            width="0"
            style="display:none;visibility:hidden"
          ></iframe>
        `
      }}
    />
  );
}
