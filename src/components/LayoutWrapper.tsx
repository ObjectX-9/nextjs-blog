'use client';

import { usePathname } from 'next/navigation';
import dynamic from 'next/dynamic';

const SidePanel = dynamic(() => import('./SidePanel'));
const PublicSiteRuntime = dynamic(() => import('./PublicSiteRuntime'), { ssr: false });

export default function LayoutWrapper({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  if (pathname === '/admin' || pathname?.startsWith('/admin/')) {
    return <>{children}</>;
  }

  const showSidePanel = !pathname?.includes('/verify');

  return (
    <>
      <PublicSiteRuntime />
      {pathname === '/login' ? children : (
        <div className="min-h-screen bg-white lg:flex">
          {showSidePanel && <SidePanel />}
          <div className="flex flex-1">{children}</div>
        </div>
      )}
    </>
  );
}
