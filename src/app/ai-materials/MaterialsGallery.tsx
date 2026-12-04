"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Code, Download, ImageIcon, Search } from "lucide-react";
import { memo, useMemo, useState } from "react";
import { isMaterialVideo, materialsPath, type GenerationCategory } from "@/app/ai-practice/generation";
import CopyPromptButton from "@/components/CopyPromptButton";
import MaterialExamplePreview from "./MaterialExamplePreview";
import type { MaterialExampleId } from "./material-examples";
import styles from "./materials-gallery.module.css";

export type Material = {
  id: string;
  title: string;
  summary: string;
  image: string;
  href: string;
  download: string;
  content: string;
  category: string;
  categoryName?: string;
  subcategoryId?: string;
  exampleId?: MaterialExampleId;
};

const MaterialCard = memo(function MaterialCard({ material, label, phonePreview }: {
  material: Material;
  label?: string;
  phonePreview: boolean;
}) {
  const [failedPreview, setFailedPreview] = useState<string>();
  const [promptOpen, setPromptOpen] = useState(false);
  const { id, title, summary, image, href, download, content, category, exampleId } = material;
  const isMotion = category === "motion";
  const promptId = `material-prompt-${id}`;
  const hasPreview = image && image !== failedPreview;
  const example = exampleId ? <MaterialExamplePreview id={exampleId} /> : undefined;
  const framedPhone = category === "mobile-app" && (phonePreview || example);
  const video = hasPreview && isMaterialVideo(image) ? (
    <video src={image} controls playsInline preload="none" aria-label={title}
      className={styles.video} onError={() => setFailedPreview(image)} />
  ) : undefined;

  return (
    <article id={`material-${id}`} data-format={category} className={styles.card}>
      <div className={styles.artwork}>
        {category === "web-design" && (example || hasPreview) ? (
          <div className={styles.laptop}>
            <div className={styles.laptopLid}>
              <div className={styles.laptopScreen}>
                {example ?? video ?? (
                  <Image src={image} alt={`${title}的网页预览`} fill unoptimized
                    sizes="(min-width: 1280px) 380px, (min-width: 768px) 43vw, 80vw"
                    onError={() => setFailedPreview(image)} />
                )}
              </div>
            </div>
            <div aria-hidden="true" className={styles.laptopBase} />
          </div>
        ) : framedPhone && !video && (example || hasPreview) ? (
          <div className={styles.posterFrame}>
            <div className={styles.device}>
              <div className={styles.deviceScreen}>
                {example ?? (
                  <Image src={image} alt={`${title}的预览`} fill unoptimized
                    sizes="(min-width: 768px) 250px, 35vw"
                    onError={() => setFailedPreview(image)} />
                )}
              </div>
            </div>
          </div>
        ) : example ?? video ?? (hasPreview ? (
          <div className={styles.posterFrame}>
            <Image src={image} alt={`${title}的预览`} width={0} height={0} unoptimized
              sizes="(min-width: 1600px) 380px, (min-width: 768px) 45vw, 92vw"
              className={styles.poster} onError={() => setFailedPreview(image)} />
          </div>
        ) : (
          <span className={styles.noPreview}>
            <ImageIcon size={23} aria-hidden="true" /> 暂无预览
          </span>
        ))}
      </div>
      <div className={styles.caption}>
        <div className={styles.cardHeading}>
          <h2>{title}</h2>
          {label && <span>{label}</span>}
          {exampleId && <span className={styles.exampleLabel}>示例</span>}
        </div>
        {summary && <p className={styles.summary}>{summary}</p>}
        <div className={styles.actions}>
          <CopyPromptButton text={content} />
          {isMotion && (
            <button type="button" aria-expanded={promptOpen} aria-controls={promptId}
              aria-label={promptOpen ? "收起 Prompt" : "查看 Prompt"}
              title={promptOpen ? "收起 Prompt" : "查看 Prompt"}
              onClick={() => setPromptOpen((open) => !open)}>
              <Code size={15} aria-hidden="true" />
            </button>
          )}
          {href && <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-zinc-600 hover:underline">
            来源 <ArrowUpRight size={13} aria-hidden="true" />
          </a>}
          {download && <a href={download} target="_blank" rel="noopener noreferrer" download className="inline-flex items-center gap-1 text-xs text-zinc-600 hover:underline">
            <Download size={13} aria-hidden="true" /> 素材
          </a>}
        </div>
        {isMotion ? (
          <pre id={promptId} hidden={!promptOpen} tabIndex={0} className={styles.motionPrompt}>{content}</pre>
        ) : (
          <details className={styles.prompt}>
            <summary>查看 Prompt</summary>
            <pre tabIndex={0}>{content}</pre>
          </details>
        )}
      </div>
    </article>
  );
});

export default function MaterialsGallery({ title, sectionTitle, description, categoryId, overviewCategories, subcategories, materials }: {
  title: string;
  sectionTitle: string;
  description: string;
  categoryId?: string;
  overviewCategories: { id: string; name: string; count: number }[];
  subcategories: GenerationCategory[];
  materials: Material[];
}) {
  const [query, setQuery] = useState("");
  const [subcategoryId, setSubcategoryId] = useState("");
  const mobileGallery = categoryId === "mobile-app";
  const subcategoryNames = useMemo(() => new Map(subcategories.map(({ id, name }) => [id, name])), [subcategories]);
  const subcategoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const material of materials) {
      if (material.subcategoryId) {
        counts.set(material.subcategoryId, (counts.get(material.subcategoryId) ?? 0) + 1);
      }
    }
    return counts;
  }, [materials]);
  const keyword = query.trim().toLowerCase();
  const visible = materials.filter((material) =>
    (!subcategoryId || material.subcategoryId === subcategoryId) &&
    (!keyword || [material.title, material.summary, material.content].some((value) => value.toLowerCase().includes(keyword))),
  );
  return (
    <main className="flex min-h-dvh min-w-0 flex-1 flex-col bg-white sm:h-dvh sm:flex-row">
      <aside className="blog-section-sidebar custom-scrollbar-thin max-h-[48dvh] flex-none overflow-y-auto border-b border-gray-200 p-4 sm:max-h-none sm:w-64 sm:border-b-0 sm:border-r sm:p-8">
        <div className="mb-6">
          <p className="mb-2 text-2xl font-bold">{sectionTitle}</p>
          {description && <p className="text-sm text-gray-600">{description}</p>}
        </div>
        {!categoryId && (
          <nav aria-label="物料栏目" className={styles.categoryList}>
            <Link href={materialsPath()} prefetch={false} aria-current="page" className={styles.categoryLink}>
              <span>全部物料</span><span className={styles.categoryCount}>{materials.length}</span>
            </Link>
            {overviewCategories.map(({ id, name, count }) => (
              <Link key={id} href={materialsPath(id)} prefetch={false} className={styles.categoryLink}>
                <span>{name}</span><span className={styles.categoryCount}>{count}</span>
              </Link>
            ))}
          </nav>
        )}
        {subcategories.length > 0 && (
          <div role="group" aria-label={`${title}分类`} className={styles.categoryList}>
            <p className="mb-1 px-3 text-sm font-medium text-gray-600">{title}分类</p>
            {[{ id: "", name: "全部分类" }, ...subcategories].map(({ id, name }) => (
              <button type="button" key={id} aria-pressed={id === subcategoryId}
                onClick={() => setSubcategoryId(id)} className={styles.categoryLink}>
                <span>{name}</span><span className={styles.categoryCount}>{id ? subcategoryCounts.get(id) ?? 0 : materials.length}</span>
              </button>
            ))}
          </div>
        )}
      </aside>
      <section className="custom-scrollbar-thin min-w-0 flex-1 sm:overflow-y-auto" aria-labelledby="materials-title">
        <div className={`${styles.frame} ${styles.content}`}>
          <div className={styles.heading}>
            <h1 id="materials-title">{subcategoryNames.get(subcategoryId) ?? title}</h1>
            <div className={styles.headingTools}>
              <label className={styles.search}>
                <span className="sr-only">搜索物料</span>
                <Search size={15} aria-hidden="true" />
                <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索素材或 Prompt" />
              </label>
              <span aria-live="polite" className={styles.count}>{visible.length} 件物料</span>
            </div>
          </div>
          {visible.length > 0 ? (
            <div className={styles.grid} data-layout={categoryId ?? "all"}>
              {visible.map((material) => (
                <MaterialCard key={material.id} material={material} phonePreview={mobileGallery}
                  label={categoryId ? subcategoryNames.get(material.subcategoryId ?? "") : material.categoryName} />
              ))}
            </div>
          ) : (
            <div role="status" className={styles.empty}>
              <ImageIcon size={24} aria-hidden="true" />
              <p>{keyword ? "没有找到匹配的物料" : "此分类暂无物料"}</p>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
