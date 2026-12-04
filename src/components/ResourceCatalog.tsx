"use client";

import { Fragment, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ChevronRight, Download, FileText, RefreshCw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import CopyPromptButton from "@/components/CopyPromptButton";
import SkillProductCover from "@/components/SkillProductCover";
import MediaCardSkeleton from "@/components/MediaCardSkeleton";
import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";

const coverSizes = "(min-width: 2300px) 22vw, (min-width: 1740px) 26vw, (min-width: 1280px) calc(50vw - 317px), (min-width: 1024px) calc(100vw - 562px), calc(100vw - 34px)";
const productActionClass = "h-9 gap-1 rounded-full px-1.5 shadow-none [&>svg]:hidden [&>svg]:size-3.5 [&>svg]:shrink-0 min-[420px]:[&>svg]:block";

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
    product?: { category?: string; price?: string; purchasePending?: boolean };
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
  error?: string;
  onRetry?: () => void;
  ordersHref?: string;
  productCatalog?: boolean;
}

export default function ResourceCatalog({
  title, description, allLabel, searchPlaceholder, categories: resourceCategories,
  additionalCategories = [], framedCovers = false, loading = false, ordersHref, productCatalog = false,
  error, onRetry,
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

  const gridClass = productCatalog
    ? "grid max-w-[84rem] grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))] gap-4 xl:gap-6"
    : "blog-card-grid grid gap-4 xl:grid-cols-2 xl:gap-6";

  function markCoverFailed(url: string) {
    setFailedCovers((previous) => new Set(previous).add(url));
  }

  const selectCategory = (id: string) => {
    setCategoryId(id);
    setQuery("");
    setShowMobileList(true);
  };

  const loadFailure = (
    <div role="alert" className="space-y-3 rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-6 text-center">
      <p className="text-sm font-medium text-zinc-800">{error}</p>
      {onRetry && <Button type="button" onClick={onRetry} disabled={loading} className="h-10 gap-2 rounded-full px-5">
        <RefreshCw size={15} aria-hidden="true" /> 重新加载
      </Button>}
    </div>
  );

  return (
    <main className="flex h-dvh min-w-0 flex-1 bg-white">
      {loading && <SkeletonStatus>正在加载资源目录</SkeletonStatus>}
      <aside className={`${showMobileList ? "hidden lg:block" : "block"} blog-section-sidebar custom-scrollbar-thin w-full shrink-0 overflow-y-auto p-4 pb-24 lg:w-64 lg:border-r lg:border-gray-200 lg:pb-4`}>
        <h1 className="mb-1 text-2xl font-bold lg:text-lg">{title}</h1>
        <p className="mb-6 text-sm text-gray-600">{description}</p>
        {ordersHref && <Link href={ordersHref} className="mb-5 inline-flex min-h-9 items-center text-sm font-medium underline underline-offset-4">我的订单</Link>}
        {error && <div className="mb-5 lg:hidden">{loadFailure}</div>}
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
                {loading ? <Skeleton className="h-3 w-8" /> : <span className="shrink-0 text-sm tabular-nums opacity-70">{error ? "—" : `${items.length} 个`}</span>}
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
          <div className={gridClass}>
            {[0, 1, 2].map((index) => <MediaCardSkeleton key={index} />)}
          </div>
        ) : error ? loadFailure : items.length ? (
          <div className={gridClass}>
            {items.map(({ id, title, description, href, imageUrl, downloadUrl, promptText, promptLabel, optimizeCover, coverBackground, product }) => product ? (
              <article key={id} className="flex min-w-0 flex-col rounded-3xl border border-zinc-200 bg-white p-3 shadow-sm transition-shadow hover:shadow-md motion-reduce:transition-none">
                <Link href={href} prefetch={false} aria-labelledby={`skill-product-${id}`}
                  className="group block flex-1 rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
                  <SkillProductCover src={imageUrl && !failedCovers.has(imageUrl) ? imageUrl : undefined}
                    bare background={coverBackground} sizes="(min-width: 1024px) 430px, calc(100vw - 56px)"
                    onError={imageUrl ? () => markCoverFailed(imageUrl) : undefined} />
                  <div className="px-2 pb-4 pt-4">
                    {product.category && <p className="mb-1.5 text-xs font-medium text-zinc-600">{product.category}</p>}
                    <h3 id={`skill-product-${id}`} className="text-[1.0625rem] font-semibold leading-snug tracking-tight text-zinc-950 [overflow-wrap:anywhere] group-hover:underline group-hover:underline-offset-4">
                      {title}
                    </h3>
                    <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-zinc-600 [overflow-wrap:anywhere]">{description}</p>
                  </div>
                </Link>
                <div className={`mx-2 border-t border-zinc-100 pb-1 pt-3 ${promptText || downloadUrl ? "space-y-2.5" : "flex items-center justify-between gap-3"}`}>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-lg font-semibold leading-none tracking-tight text-zinc-950 tabular-nums">
                      {product.purchasePending ? "暂未开放" : product.price ?? "免费"}
                    </span>
                    {!product.purchasePending && product.price && <span className="text-xs text-zinc-600">永久</span>}
                  </div>
                  <div className={promptText || downloadUrl ? "flex gap-1.5 [&>*]:grow" : undefined}>
                    <Button asChild size="sm" className={productActionClass}>
                      <Link href={href} prefetch={false} aria-label={`查看 ${title} 的产品详情`}>产品详情 <ChevronRight size={14} aria-hidden="true" /></Link>
                    </Button>
                    {promptText && <CopyPromptButton text={promptText} label={promptLabel} className={productActionClass} />}
                    {downloadUrl && (
                      <Button asChild variant="outline" size="sm" className={productActionClass}>
                        <a href={downloadUrl} download aria-label={`下载 ${title} ZIP`}>
                          <Download size={16} aria-hidden="true" /> 下载 ZIP
                        </a>
                      </Button>
                    )}
                  </div>
                </div>
              </article>
            ) : (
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
                          onError={() => markCoverFailed(imageUrl)}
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
