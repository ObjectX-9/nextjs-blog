"use client";

import { Fragment, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ChevronRight, Download, FileText, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import CopyPromptButton from "@/components/CopyPromptButton";
import MediaCardSkeleton from "@/components/MediaCardSkeleton";
import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";

const coverSizes = "(min-width: 2300px) 22vw, (min-width: 1740px) 26vw, (min-width: 1280px) calc(50vw - 317px), (min-width: 1024px) calc(100vw - 562px), calc(100vw - 34px)";

export interface CatalogCategory {
  id: string;
  name: string;
  items: {
    id: string;
    title: string;
    description: string;
    href: string;
    imageUrl?: string;
    downloadUrl?: string;
    promptText?: string;
    promptLabel?: string;
    optimizeCover?: boolean;
    coverBackground?: string;
  }[];
}

interface ResourceCatalogProps {
  title: string;
  description: string;
  allLabel: string;
  searchPlaceholder: string;
  categories: CatalogCategory[];
  additionalCategories?: CatalogCategory[];
  framedCovers?: boolean;
  loading?: boolean;
}

export default function ResourceCatalog({
  title, description, allLabel, searchPlaceholder, categories: resourceCategories,
  additionalCategories = [], framedCovers = false, loading = false,
}: ResourceCatalogProps) {
  const [categoryId, setCategoryId] = useState("all");
  const [showMobileList, setShowMobileList] = useState(false);
  const [query, setQuery] = useState("");
  const [failedCovers, setFailedCovers] = useState(() => new Set<string>());
  const allItems = useMemo(() => resourceCategories.flatMap(({ items }) => items), [resourceCategories]);
  const categories = [
    { id: "all", name: allLabel, items: allItems },
    ...resourceCategories,
    ...additionalCategories,
  ];
  const category = categories.find(({ id }) => id === categoryId) ?? categories[0];
  const searchTerm = query.trim().toLowerCase();
  const items = useMemo(() => searchTerm
    ? category.items.filter(({ title, description }) =>
        title.toLowerCase().includes(searchTerm) || description.toLowerCase().includes(searchTerm)
      )
    : category.items, [category.items, searchTerm]);

  const selectCategory = (id: string) => {
    setCategoryId(id);
    setQuery("");
    setShowMobileList(true);
  };

  return (
    <main className="flex h-dvh min-w-0 flex-1 bg-white">
      {loading && <SkeletonStatus>正在加载资源目录</SkeletonStatus>}
      <aside className={`${showMobileList ? "hidden lg:block" : "block"} blog-section-sidebar custom-scrollbar-thin w-full shrink-0 overflow-y-auto p-4 pb-24 lg:w-64 lg:border-r lg:border-gray-200 lg:pb-4`}>
        <h1 className="mb-1 text-2xl font-bold lg:text-lg">{title}</h1>
        <p className="mb-6 text-sm text-gray-600">{description}</p>
        <nav aria-label="内容分类" className="space-y-2">
          <h2 className="mb-2 text-sm font-medium text-gray-600">{additionalCategories.length ? "类型" : "分类"}</h2>
          {categories.map(({ id, name, items }, index) => (
            <Fragment key={id}>
              {index === resourceCategories.length + 1 && <h2 className="pt-4 text-sm font-medium text-gray-600">分类</h2>}
              <button
                type="button"
                aria-pressed={id === categoryId}
                onClick={() => selectCategory(id)}
                className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border border-gray-200 p-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gray-500 lg:border-transparent lg:p-2 ${
                  id === categoryId ? "lg:bg-black lg:text-white" : "hover:bg-gray-100"
                }`}
              >
                <span className="min-w-0 font-medium [overflow-wrap:anywhere]">{name}</span>
                {loading ? <Skeleton className="h-3 w-8" /> : <span className="shrink-0 text-sm tabular-nums opacity-70">{items.length} 个</span>}
              </button>
            </Fragment>
          ))}
        </nav>
      </aside>

      <section className={`${showMobileList ? "block" : "hidden lg:block"} blog-content-gutter custom-scrollbar-thin min-w-0 flex-1 overflow-y-auto p-4 pb-24 lg:p-8`} aria-labelledby="resource-catalog-heading">
        <button type="button" onClick={() => setShowMobileList(false)} className="mb-4 inline-flex min-h-11 items-center gap-2 rounded-sm py-2 text-sm text-gray-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500 lg:hidden">
          <ArrowLeft size={16} aria-hidden="true" />
          返回分类
        </button>
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <h2 id="resource-catalog-heading" className="min-w-0 flex-1 text-2xl font-bold [overflow-wrap:anywhere]">{category.name}</h2>
          <label className="relative block w-full shrink-0 sm:max-w-xs">
            <span className="sr-only">搜索当前分类</span>
            <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={searchPlaceholder}
              className="min-h-11 w-full rounded-lg border border-gray-300 py-2 pl-9 pr-3 text-base lg:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-600"
            />
          </label>
        </div>

        {loading ? (
          <div className="blog-card-grid grid gap-4 xl:grid-cols-2 xl:gap-6">
            {[0, 1, 2].map((index) => <MediaCardSkeleton key={index} />)}
          </div>
        ) : items.length ? (
          <div className="blog-card-grid grid gap-4 xl:grid-cols-2 xl:gap-6">
            {items.map(({ id, title, description, href, imageUrl, downloadUrl, promptText, promptLabel, optimizeCover, coverBackground }) => (
              <article key={id} className="blog-glass-card flex min-w-0 flex-col overflow-hidden rounded-lg border border-gray-200 transition-shadow hover:shadow-lg motion-reduce:transition-none">
                <Link href={href} prefetch={false} className="block flex-1 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2">
                  <div
                    className="relative grid aspect-video place-items-center border-b border-gray-200 bg-gray-100"
                    style={coverBackground ? { backgroundColor: coverBackground } : undefined}
                  >
                    {imageUrl && !failedCovers.has(imageUrl) ? (
                      <div className={framedCovers ? "absolute inset-0 flex items-center justify-center p-[3%]" : "absolute inset-0"}>
                        <Image
                          src={imageUrl}
                          alt=""
                          fill={!framedCovers}
                          width={framedCovers ? 0 : undefined}
                          height={framedCovers ? 0 : undefined}
                          unoptimized={!optimizeCover}
                          sizes={coverSizes}
                          onError={() => setFailedCovers((previous) => new Set(previous).add(imageUrl))}
                          className={framedCovers
                            ? "h-auto max-h-full w-auto max-w-full flex-none rounded-2xl shadow-md"
                            : coverBackground ? "object-contain p-[6%]" : "object-cover"}
                        />
                      </div>
                    ) : <FileText size={36} aria-hidden="true" className="text-gray-400" />}
                  </div>
                  <div className="p-4">
                    <div className="mb-2 flex items-start gap-2">
                      <FileText size={16} aria-hidden="true" className="mt-1 shrink-0 text-gray-500" />
                      <h3 className="min-w-0 flex-1 font-medium [overflow-wrap:anywhere]">{title}</h3>
                      <ChevronRight size={16} aria-hidden="true" className="mt-1 shrink-0 text-gray-500" />
                    </div>
                    <p className="text-sm text-gray-600 [overflow-wrap:anywhere]">{description}</p>
                  </div>
                </Link>
                {(promptText || downloadUrl) && (
                  <div className="flex flex-wrap justify-end gap-2 px-4 pb-4">
                    {promptText && <CopyPromptButton text={promptText} label={promptLabel} />}
                    {downloadUrl && (
                      <Button asChild variant="outline" size="sm" className="gap-2">
                        <a href={downloadUrl} download aria-label={`下载 ${title} ZIP`}>
                          <Download size={16} aria-hidden="true" />
                          下载 ZIP
                        </a>
                      </Button>
                    )}
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : (
          <p role="status" className="rounded-lg border border-gray-200 px-4 py-10 text-center text-sm text-gray-600">
            {searchTerm ? "没有找到匹配的内容" : "这个分类暂时没有内容"}
          </p>
        )}
      </section>
    </main>
  );
}
