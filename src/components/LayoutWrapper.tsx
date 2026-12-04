'use client';

import { usePathname } from 'next/navigation';
import dynamic from 'next/dynamic';
import './blog-layout.css';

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
        <div className="blog-shell min-h-dvh bg-white lg:flex">
          {showSidePanel && <SidePanel />}
          <div className="flex min-w-0 flex-1">{children}</div>
        </div>
      )}
    </>
  );
}
