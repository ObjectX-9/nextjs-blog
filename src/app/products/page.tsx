"use client";

import { useLayoutEffect, useState } from "react";
import Image from "next/image";
import { ArrowUpRight, ImageIcon } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import SiteScreenshot from "@/components/SiteScreenshot";
import { Button } from "@/components/ui/button";
import { loadProjectOverview, peekProjectOverview, PRODUCTS_CATEGORY_NAME, type ProjectOverview, type PublicProject } from "@/app/projects/public-data";
import trainingPoster from "../../../public/products/fitness-cat-training.webp";
import trainingDemo from "../../../public/products/fitness-cat-training.gif";
import coachPoster from "../../../public/products/fitness-cat-ai-coach.webp";
import progressPoster from "../../../public/products/fitness-cat-progress.webp";
import styles from "./products.module.css";

const screenshotSizes = "(min-width: 1280px) 880px, (min-width: 1024px) 75vw, 90vw";
type Product = Pick<PublicProject, "_id" | "title" | "description" | "imageUrl" | "url">;

const fitnessCat: Product = {
  _id: "fitness-cat",
  title: "健身猫",
  description: "用健身猫安排力量和有氧训练、记录饮食与训练进展，也能和 AI 教练肥特聊动作、训练和恢复。",
  url: "https://fitnesscat.net/",
};

const fitnessCatScreens: { id: string; label: string; description: string; image: string; gif?: string }[] = [
  { id: "training", label: "训练计划", description: "把力量和有氧编排进同一周训练计划，按训练日查看动作。", image: trainingPoster.src, gif: trainingDemo.src },
  { id: "coach", label: "AI 教练", description: "动作怎么做、今天怎么练，可以直接问 AI 教练肥特。", image: coachPoster.src },
  { id: "progress", label: "进展记录", description: "回看训练次数、时长和连续打卡，也能查看饮食记录。", image: progressPoster.src },
];

type ProductsState =
  | { status: "loading" | "error" }
  | { status: "ready"; products: PublicProject[] };

function FitnessCatShowcase({ product }: { product: Product }) {
  const [failedImage, setFailedImage] = useState<string>();
  const [trainingPosterReady, setTrainingPosterReady] = useState(false);
  const customImage = product.imageUrl !== failedImage ? product.imageUrl : undefined;
  const customScreen = customImage && { id: "custom", label: "产品截图", description: "", image: customImage };
  const screens = customScreen ? [customScreen, ...fitnessCatScreens] : fitnessCatScreens;
  const [selectedId, setSelectedId] = useState(screens[0].id);
  const active = screens.find(({ id }) => id === selectedId) ?? screens[0];
  const activeIndex = Math.max(0, fitnessCatScreens.findIndex(({ id }) => id === active.id));
  const arrangedScreens = [...fitnessCatScreens.slice(activeIndex), ...fitnessCatScreens.slice(0, activeIndex)];
  const devicePositions = [styles.frontDevice, styles.rightDevice, styles.leftDevice];

  return (
    <article className={`${styles.showcase} overflow-hidden rounded-2xl border border-gray-200 bg-white`}>
      <div className={`${styles.showcaseHeader} flex flex-col items-start gap-5 px-5 sm:flex-row sm:items-end sm:justify-between sm:px-9`}>
        <div className="min-w-0">
          <h2 className={styles.title}>{product.title}</h2>
          <p className={`${styles.description} max-w-xl whitespace-pre-line text-sm text-gray-700 sm:text-base`}>{product.description || fitnessCat.description}</p>
        </div>
        <Button asChild className="group min-h-11 shrink-0 gap-3 rounded-full bg-black px-5 hover:bg-gray-800">
          <a href={fitnessCat.url} target="_blank" rel="noopener noreferrer">
            体验健身猫
            <ArrowUpRight size={16} aria-hidden="true" className="motion-safe:transition-transform motion-safe:group-hover:-translate-y-0.5 motion-safe:group-hover:translate-x-0.5" />
          </a>
        </Button>
      </div>
      <div data-screen={active.id} className={`${styles.preview} mx-3 mb-3 overflow-hidden rounded-xl`}>
        <div className={`${styles.previewText} flex min-w-0 flex-col justify-center px-5 sm:px-8 xl:px-10`}>
          <div aria-live="polite" className="space-y-2">
            <h3 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">{active.label}</h3>
            {active.description && <p className={`${styles.previewDescription} max-w-[24ch] text-sm leading-6 text-slate-700`}>{active.description}</p>}
          </div>
          <div role="group" aria-label="切换产品截图" className="flex flex-wrap gap-2">
            {screens.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                aria-pressed={active.id === id}
                onClick={() => setSelectedId(id)}
                className="rounded-full border border-slate-900/20 px-3 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-white/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 aria-pressed:border-slate-950 aria-pressed:bg-slate-950 aria-pressed:text-white"
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className={styles.devices}>
          {active.id === "custom" ? (
            <Image src={active.image} alt="健身猫产品截图" fill unoptimized sizes="(min-width: 768px) 50vw, 95vw" className="object-contain p-5 sm:p-8" onError={() => setFailedImage(active.image)} />
          ) : (
            arrangedScreens.map((screen, index) => {
              const isFront = index === 0;
              const gif = isFront ? screen.gif : undefined;
              return (
                <div key={screen.id} className={`${styles.device} ${devicePositions[index]}`} aria-hidden={!isFront}>
                  <div className={styles.deviceScreen}>
                    <picture>
                      {gif && trainingPosterReady && <source media="(prefers-reduced-motion: no-preference)" srcSet={gif} />}
                      <Image
                        src={screen.image}
                        alt={isFront ? `健身猫${screen.label}界面` : ""}
                        fill
                        sizes={isFront ? "220px" : "180px"}
                        onLoad={screen.gif ? () => setTrainingPosterReady(true) : undefined}
                        className={isFront ? styles.screen : "object-cover"}
                      />
                    </picture>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </article>
  );
}

function ProductCard({ product }: { product: Product }) {
  const { title, description, imageUrl } = product;
  const [hasImageError, setHasImageError] = useState(false);
  const url = product.url?.trim();
  const experienceUrl = url && /^https?:\/\//i.test(url) ? url : undefined;
  const screenshotPlaceholder = (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-gray-600">
      <ImageIcon size={24} strokeWidth={1.5} aria-hidden="true" />
      <span className="text-sm">暂无产品截图</span>
    </div>
  );

  return (
    <article className="overflow-hidden rounded-xl border border-gray-200 bg-white p-4 transition-colors hover:border-gray-300 sm:p-6">
      <h2 className="mb-4 break-words text-xl font-semibold sm:text-2xl">{title}</h2>
      <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-gray-50 sm:aspect-[16/9] sm:max-h-[26rem]">
        <div className="absolute inset-3 sm:inset-5">
          {imageUrl && !hasImageError ? (
            <Image
              src={imageUrl}
              alt={`${title}的产品截图`}
              fill
              sizes={screenshotSizes}
              unoptimized
              className="object-contain"
              onError={() => setHasImageError(true)}
            />
          ) : experienceUrl ? (
            <SiteScreenshot url={experienceUrl} title={`${title}的网页预览`} sizes={screenshotSizes} className="absolute inset-0">
              {screenshotPlaceholder}
            </SiteScreenshot>
          ) : screenshotPlaceholder}
        </div>
      </div>

      <div className="mt-4 flex min-w-0 flex-col items-start">
        {description && <p className="whitespace-pre-line break-words text-sm leading-relaxed text-gray-700 sm:text-base">{description}</p>}
        {experienceUrl && (
          <Button asChild className="mt-5 min-h-11 gap-2">
            <a href={experienceUrl} target="_blank" rel="noopener noreferrer" aria-label={`立即体验 ${title}（在新窗口打开）`}>
              立即体验
              <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          </Button>
        )}
      </div>
    </article>
  );
}

export default function ProductsPage() {
  const [state, setState] = useState<ProductsState>({ status: "loading" });

  useLayoutEffect(() => {
    const applyOverview = ({ projects, categories }: ProjectOverview) => {
      const productCategoryIds = new Set(categories.filter(({ name }) => name.trim() === PRODUCTS_CATEGORY_NAME).map(({ _id }) => _id));
      const products = projects.filter(({ categoryId }) => productCategoryIds.has(categoryId));
      setState({ status: "ready", products });
    };
    const cached = peekProjectOverview();
    if (cached) {
      applyOverview(cached);
      return;
    }

    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      void loadProjectOverview()
        .then((overview) => { if (active) applyOverview(overview); })
        .catch(() => { if (active) setState({ status: "error" }); });
    });
    return () => { active = false; };
  }, []);

  const savedProducts = state.status === "ready" ? state.products : [];
  const featuredProduct = savedProducts.find(({ title }) => title.trim() === fitnessCat.title) ?? fitnessCat;
  const otherProducts = savedProducts.filter(({ _id }) => _id !== featuredProduct._id);

  return (
    <main className={`${styles.page} custom-scrollbar-thin min-w-0 flex-1 overflow-y-auto bg-white`}>
      <div className={`${styles.pageContent} mx-auto max-w-5xl px-4 pb-24 sm:px-6 lg:pb-16`}>
        <div className={styles.firstFold}>
          <PageHeader title="我的产品" showShare={false} />
          <FitnessCatShowcase key={featuredProduct._id} product={featuredProduct} />
        </div>
        {otherProducts.length > 0 && (
          <div className="mt-6 grid gap-4 sm:gap-6">
            {otherProducts.map((product) => <ProductCard key={product._id} product={product} />)}
          </div>
        )}
        {state.status === "error" && (
          <p role="status" className="mt-4 text-sm text-gray-600">后台产品暂时无法加载。</p>
        )}
      </div>
    </main>
  );
}
