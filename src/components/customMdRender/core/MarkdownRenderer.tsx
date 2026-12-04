'use client';
import { useEffect, useRef } from 'react';
import Viewer from '@toast-ui/editor/dist/toastui-editor-viewer';
import type { CustomHTMLRenderer } from '@toast-ui/editor-types';
import '@toast-ui/editor/dist/toastui-editor-viewer.css';
import 'prismjs/themes/prism.css';
import '@toast-ui/editor-plugin-code-syntax-highlight/dist/toastui-editor-plugin-code-syntax-highlight.css';
// 导入常用语言支持
import codeSyntaxHighlight from '@toast-ui/editor-plugin-code-syntax-highlight';
import Prism from 'prismjs';
import 'prismjs/components/prism-javascript';
import 'prismjs/components/prism-typescript';
import 'prismjs/components/prism-jsx';
import 'prismjs/components/prism-tsx';
import 'prismjs/components/prism-css';
import 'prismjs/components/prism-scss';
import 'prismjs/components/prism-json';
import 'prismjs/components/prism-markdown';
import 'prismjs/components/prism-bash';
import 'prismjs/components/prism-python';
import 'prismjs/components/prism-java';
import 'prismjs/components/prism-c';
import 'prismjs/components/prism-cpp';
import 'prismjs/components/prism-csharp';
import 'prismjs/components/prism-go';
import 'prismjs/components/prism-rust';
import 'prismjs/components/prism-sql';
import { ImagePreview, useImagePreview } from '../components/ImagePreview';

const getHtmlRenderers = (imageBasePath?: string): CustomHTMLRenderer => ({
  table: (_node, context) => {
    const token = context.origin?.() ?? null;
    if (!token || Array.isArray(token) || token.type !== 'openTag') return token;
    return { ...token, attributes: { ...token.attributes, tabindex: '0' } };
  },
  image: (_node, context) => {
    const token = context.origin?.() ?? null;
    if (!token || Array.isArray(token) || token.type !== 'openTag') return token;

    const attributes = { ...token.attributes, loading: 'lazy', decoding: 'async' };
    const src = token.attributes?.src;
    if (imageBasePath && typeof src === 'string' && src && !/^(?:[a-z][\w+.-]*:|[/#])/i.test(src)) {
      const base = new URL(imageBasePath, window.location.origin);
      const imageUrl = new URL(src, base);
      Object.assign(attributes, { src: imageUrl.pathname + imageUrl.search + imageUrl.hash });
    }
    return { ...token, attributes };
  },
});

interface MarkdownRendererProps {
  content: string;
  isMobile?: boolean;
  theme?: 'default' | 'github' | 'notion' | 'dark' | 'academic' | 'minimal' | 'material' | 'dracula' | 'solarized-light' | 'vscode' | 'monokai' | 'typora' | 'bear';
  className?: string;
  imageBasePath?: string;
  enableImagePreview?: boolean; // 是否启用图片预览功能
}

export const MarkdownRenderer = ({
  content,
  isMobile = false,
  theme = 'github',
  className = '',
  imageBasePath,
  enableImagePreview = true
}: MarkdownRendererProps) => {
  const viewerRef = useRef<Viewer | null>(null);
  const viewerElementRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const renderedContent = useRef(content);

  // 使用图片预览钩子
  const { previewImage, closePreview } = useImagePreview({
    enableImagePreview,
    containerRef
  });

  // 获取主题CSS类名
  const getThemeClass = () => {
    if (theme === 'default') return '';
    return `markdown-theme-${theme}`;
  };

  useEffect(() => {
    if (!viewerElementRef.current) return;

    const viewer = new Viewer({
      el: viewerElementRef.current,
      initialValue: renderedContent.current,
      customHTMLRenderer: getHtmlRenderers(imageBasePath),
      plugins: [[codeSyntaxHighlight, { highlighter: Prism }]],
    });
    viewerRef.current = viewer;

    return () => {
      viewer.destroy();
      viewerRef.current = null;
    };
  }, [imageBasePath]);

  // 当内容变化时更新viewer
  useEffect(() => {
    if (viewerRef.current && renderedContent.current !== content) {
      viewerRef.current.setMarkdown(content);
      renderedContent.current = content;
    }
  }, [content]);

  useEffect(() => {
    viewerElementRef.current?.querySelectorAll('pre').forEach((block) => {
      block.tabIndex = 0;
    });
  }, [content, imageBasePath]);

  return (
    <>
      <div
        ref={containerRef}
        className={`
          markdown-content 
          ${getThemeClass()} 
          ${isMobile ? 'text-sm' : ''} 
          ${className}
        `}
      >
        <div ref={viewerElementRef} />
      </div>

      {/* 图片预览弹窗 */}
      {previewImage && (
        <ImagePreview
          src={previewImage.src}
          alt={previewImage.alt}
          onClose={closePreview}
        />
      )}
    </>
  );
};
