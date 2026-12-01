'use client';

import dynamic from 'next/dynamic';

export function AdminEditorLoading({ label = '正在加载编辑器…' }: { label?: string }) {
  return (
    <div className="flex h-full items-center justify-center" role="status">
      <div className="text-center text-muted-foreground">
        <span aria-hidden="true" className="mx-auto block size-8 animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none" />
        <div className="mt-2">{label}</div>
      </div>
    </div>
  );
}

export function preloadAdminMarkdownEditor() {
  // Start the same chunk while the document is still loading.
  void import('@/components/customMdRender/components/MarkdownEditor').catch(() => {});
}

export default dynamic(
  () => import('@/components/customMdRender/components/MarkdownEditor').then(module => module.MarkdownEditor),
  {
    ssr: false,
    loading: () => <AdminEditorLoading />,
  },
);
