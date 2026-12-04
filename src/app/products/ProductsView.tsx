"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import Image from "next/image";
import { ArrowDown, ArrowUpRight, ImageIcon, Pause, Play } from "lucide-react";
import SiteScreenshot from "@/components/SiteScreenshot";
import { Button } from "@/components/ui/button";
import { findFeaturedProduct, loadProjectOverview, peekProjectOverview, PRODUCTS_CATEGORY_NAME, type ProjectOverview, type PublicProject } from "@/app/projects/public-data";
import styles from "./products.module.css";

const screenshotSizes = "(min-width: 1536px) 430px, (min-width: 768px) 45vw, 92vw";
type Product = Pick<PublicProject, "_id" | "title" | "description" | "imageUrl" | "url">;

type Showcase = {
  title: string;
  description: string;
  url: string;
  linkLabel: string;
  imageAlt: string;
  customLabel: string;
  screens: { id: string; label: string; description: string; image: string; imageAlt: string; gif?: string }[];
};

type ProductsState =
  | { status: "loading" | "error" }
  | { status: "ready"; products: PublicProject[] };

type CarouselDrag = {
  pointerId: number;
  startX: number;
  startPosition: number;
  deviceWidth: number;
  moved: boolean;
};

function wrapCarouselIndex(index: number, length: number) {
  return ((index % length) + length) % length;
}

function carouselOffset(index: number, center: number, length: number) {
  return wrapCarouselIndex(index - center + length / 2, length) - length / 2;
}

function deviceFrame(index: number, center: number, length: number) {
  const offset = carouselOffset(index, center, length);
  const distance = Math.abs(offset);
  return {
    "--device-offset": offset,
    "--device-distance": distance,
    zIndex: Math.round(100 - distance * 10),
    visibility: distance < 3.75 ? "visible" : "hidden",
  } as const satisfies CSSProperties & { "--device-offset": number; "--device-distance": number };
}

function FitnessCatShowcase({ product, showcase }: { product: Product; showcase: Showcase }) {
  const { screens: fitnessCatScreens } = showcase;
  const [failedImage, setFailedImage] = useState<string>();
  const [trainingPosterReady, setTrainingPosterReady] = useState(false);
  const [motionAllowed, setMotionAllowed] = useState(false);
  const [stageVisible, setStageVisible] = useState(false);
  const [paused, setPaused] = useState(false);
  const [coverSelected, setCoverSelected] = useState(false);
  const [centerSlot, setCenterSlot] = useState(0);
  const [targetSlot, setTargetSlot] = useState<number>();
  const [isDragging, setIsDragging] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const position = useRef(0);
  const lastCenterSlot = useRef(0);
  const drag = useRef<CarouselDrag | null>(null);
  const suppressDeviceClick = useRef(false);
  const paintFrame = useRef<(() => void) | null>(null);
  const customImage = product.imageUrl !== failedImage ? product.imageUrl : undefined;
  const customScreen = customImage && { id: "custom", label: showcase.customLabel, description: "", image: customImage, imageAlt: showcase.imageAlt };
  const screens = customScreen ? [...fitnessCatScreens, customScreen] : fitnessCatScreens;
  const lineup = useMemo(() => {
    const count = fitnessCatScreens.length;
    if (count < 2) return fitnessCatScreens;
    // Repeat the existing screens so a phone wraps only after it has faded offstage.
    return Array.from({ length: Math.ceil(8 / count) * count }, (_, index) => fitnessCatScreens[index % count]);
  }, [fitnessCatScreens]);
  const active = (coverSelected && customScreen) || lineup[centerSlot] || screens[0];
  const showingCover = active?.id === "custom";
  const canDrag = fitnessCatScreens.length > 1 && !showingCover;
  const canRotate = motionAllowed && canDrag;
  const playing = canRotate && !paused;

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const updateMotion = () => setMotionAllowed(motion.matches);
    updateMotion();
    motion.addEventListener("change", updateMotion);
    return () => motion.removeEventListener("change", updateMotion);
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    if (typeof IntersectionObserver === "undefined") {
      setStageVisible(true);
      return;
    }

    let intersecting = false;
    const updateVisibility = () => setStageVisible(intersecting && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      intersecting = entry.isIntersecting;
      updateVisibility();
    });
    observer.observe(stage);
    document.addEventListener("visibilitychange", updateVisibility);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", updateVisibility);
    };
  }, [lineup.length, showingCover]);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    const count = lineup.length;
    if (!stage || !count || showingCover) return;

    const devices = stage.querySelectorAll<HTMLButtonElement>("[data-product-device]");
    const paint = () => {
      devices.forEach((device, slot) => {
        const placement = deviceFrame(slot, position.current, count);
        if (placement.visibility === "hidden" && device.style.visibility === "hidden") return;
        device.style.setProperty("--device-offset", String(placement["--device-offset"]));
        device.style.setProperty("--device-distance", String(placement["--device-distance"]));
        const zIndex = String(placement.zIndex);
        if (device.style.zIndex !== zIndex) device.style.zIndex = zIndex;
        if (device.style.visibility !== placement.visibility) device.style.visibility = placement.visibility;
      });
      const centeredSlot = wrapCarouselIndex(Math.round(position.current), count);
      if (centeredSlot !== lastCenterSlot.current) {
        lastCenterSlot.current = centeredSlot;
        setCenterSlot(centeredSlot);
      }
    };
    let dragFrame: number | undefined;
    paintFrame.current = () => {
      if (dragFrame !== undefined) return;
      dragFrame = window.requestAnimationFrame(() => {
        dragFrame = undefined;
        paint();
      });
    };

    let frame: number | undefined;
    const cleanup = () => {
      paintFrame.current = null;
      if (frame !== undefined) window.cancelAnimationFrame(frame);
      if (dragFrame !== undefined) window.cancelAnimationFrame(dragFrame);
    };

    if (!motionAllowed && targetSlot !== undefined) {
      position.current = targetSlot;
      setTargetSlot(undefined);
    }
    paint();
    if (isDragging || !stageVisible || !motionAllowed || (!playing && targetSlot === undefined)) return cleanup;

    const start = position.current;
    const distance = targetSlot === undefined ? 0 : carouselOffset(targetSlot, start, count);
    let previousTime: number | undefined;
    let elapsed = 0;
    const advance = (time: number) => {
      const delta = Math.min(time - (previousTime ?? time), 50);
      previousTime = time;
      if (drag.current) {
        frame = window.requestAnimationFrame(advance);
        return;
      }
      elapsed += delta;

      if (playing) {
        position.current = wrapCarouselIndex(position.current + delta / 8500, count);
      } else {
        const progress = Math.min(elapsed / 600, 1);
        position.current = wrapCarouselIndex(start + distance * (1 - (1 - progress) ** 3), count);
      }
      paint();

      if (playing || elapsed < 600) frame = window.requestAnimationFrame(advance);
      else setTargetSlot(undefined);
    };
    frame = window.requestAnimationFrame(advance);
    return cleanup;
  }, [isDragging, lineup.length, motionAllowed, playing, showingCover, stageVisible, targetSlot]);

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (!canDrag || !event.isPrimary || event.button !== 0 || drag.current) return;
    const stage = event.currentTarget;
    const device = stage.querySelector<HTMLButtonElement>("[data-product-device]");
    if (!device?.offsetWidth) return;

    const clickedDevice = event.target instanceof Element ? event.target.closest("[data-product-device]") : null;
    (clickedDevice ?? stage).setPointerCapture(event.pointerId);
    suppressDeviceClick.current = false;
    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startPosition: position.current,
      deviceWidth: device.offsetWidth,
      moved: false,
    };
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const gesture = drag.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    const distance = event.clientX - gesture.startX;
    if (!gesture.moved) {
      if (Math.abs(distance) < 5) return;
      gesture.moved = true;
      suppressDeviceClick.current = true;
      setTargetSlot(undefined);
      setIsDragging(true);
    }

    position.current = wrapCarouselIndex(gesture.startPosition - distance / gesture.deviceWidth, lineup.length);
    paintFrame.current?.();
  }

  function finishDrag(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.pointerId !== event.pointerId) return;
    drag.current = null;
    setIsDragging(false);
  }

  function selectScreen(id: string, slot?: number) {
    setPaused(true);
    setCoverSelected(id === "custom");
    if (id === "custom") {
      setTargetSlot(undefined);
      return;
    }

    const index = fitnessCatScreens.findIndex((screen) => screen.id === id);
    const nearest = position.current + carouselOffset(index, position.current, fitnessCatScreens.length);
    setTargetSlot(slot ?? wrapCarouselIndex(Math.round(nearest), lineup.length));
  }

  return (
    <article className={`${styles.productCard} ${styles.featuredCard} blog-glass-card`} aria-labelledby="featured-product-title">
      {active && (
        <figure className={styles.preview}>
          <div
            ref={stageRef}
            className={styles.devices}
            data-draggable={canDrag}
            data-dragging={isDragging}
            onPointerDown={startDrag}
            onPointerMove={moveDrag}
            onPointerUp={finishDrag}
            onPointerCancel={finishDrag}
            onLostPointerCapture={finishDrag}
            onClickCapture={(event) => {
              if (!suppressDeviceClick.current) return;
              suppressDeviceClick.current = false;
              event.preventDefault();
              event.stopPropagation();
            }}
          >
            {showingCover ? (
              <Image
                src={active.image}
                alt={active.imageAlt}
                fill
                unoptimized
                sizes="(min-width: 1024px) 70vw, 92vw"
                className={styles.customScreen}
                onError={() => {
                  setFailedImage(active.image);
                  setCoverSelected(false);
                }}
              />
            ) : (
              lineup.map((screen, slot) => {
                const isFront = slot === centerSlot;
                const gif = isFront && stageVisible ? screen.gif : undefined;
                return (
                  <button
                    key={slot}
                    type="button"
                    className={styles.device}
                    style={deviceFrame(slot, 0, lineup.length)}
                    data-product-device=""
                    tabIndex={-1}
                    aria-label={`查看${screen.label}`}
                    aria-pressed={isFront}
                    onClick={() => selectScreen(screen.id, slot)}
                  >
                    <span className={styles.deviceScreen}>
                      <picture>
                        {gif && trainingPosterReady && <source media="(prefers-reduced-motion: no-preference)" srcSet={gif} />}
                        <Image
                          src={screen.image}
                          alt={isFront ? screen.imageAlt : ""}
                          fill
                          unoptimized
                          draggable={false}
                          sizes="(min-width: 1440px) 260px, (min-width: 768px) 210px, 158px"
                          onLoad={screen.gif ? () => setTrainingPosterReady(true) : undefined}
                          className="object-cover"
                        />
                      </picture>
                    </span>
                  </button>
                );
              })
            )}
          </div>
          <figcaption className={styles.previewCaption}>
            <div role="group" aria-label="切换产品截图" className={styles.previewControls}>
              {screens.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  className={styles.previewControl}
                  aria-pressed={active.id === id}
                  onClick={() => selectScreen(id)}
                >
                  {label}
                </button>
              ))}
            </div>
            <p className={styles.previewDescription} aria-live={playing ? "off" : "polite"}>{active.description}</p>
            {canRotate && (
              <button
                type="button"
                className={styles.playback}
                onClick={() => {
                  setTargetSlot(undefined);
                  setPaused((current) => !current);
                }}
                aria-label={playing ? "暂停轮播" : "播放轮播"}
                title={playing ? "暂停轮播" : "播放轮播"}
              >
                {playing ? <Pause size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}
              </button>
            )}
          </figcaption>
        </figure>
      )}
      <header className={styles.featuredDetails}>
        <div className="min-w-0">
          <h2 id="featured-product-title" className={styles.title}>{product.title}</h2>
          <p className={styles.description}>{product.description || showcase.description}</p>
        </div>
        <Button asChild className={styles.featuredAction}>
          <a href={showcase.url} target="_blank" rel="noopener noreferrer">
            {showcase.linkLabel}
            <ArrowUpRight size={17} aria-hidden="true" />
          </a>
        </Button>
      </header>
    </article>
  );
}

function ProductCard({ product }: { product: Product }) {
  const { title, description, imageUrl } = product;
  const [failedImage, setFailedImage] = useState<string>();
  const url = product.url?.trim();
  const experienceUrl = url && /^https?:\/\//i.test(url) ? url : undefined;
  const screenshotPlaceholder = (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-gray-600">
      <ImageIcon size={24} strokeWidth={1.5} aria-hidden="true" />
      <span className="text-sm">暂无产品截图</span>
    </div>
  );

  return (
    <article className={`${styles.productCard} blog-glass-card`}>
      <div className={styles.productImage}>
        <div className="absolute inset-3 sm:inset-5">
          {imageUrl && imageUrl !== failedImage ? (
            <Image
              src={imageUrl}
              alt={`${title}的产品截图`}
              fill
              sizes={screenshotSizes}
              unoptimized
              className="object-contain"
              onError={() => setFailedImage(imageUrl)}
            />
          ) : experienceUrl ? (
            <SiteScreenshot url={experienceUrl} title={`${title}的网页预览`} sizes={screenshotSizes} className="absolute inset-0">
              {screenshotPlaceholder}
            </SiteScreenshot>
          ) : screenshotPlaceholder}
        </div>
      </div>

      <div className={styles.productDetails}>
        <h3 className="max-w-full text-xl font-semibold tracking-tight [overflow-wrap:anywhere]">{title}</h3>
        {description && <p className="max-w-full whitespace-pre-line text-sm leading-relaxed text-gray-600 [overflow-wrap:anywhere]">{description}</p>}
        {experienceUrl && (
          <Button asChild variant="outline" className="mt-auto min-h-10 gap-2 rounded-full">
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

export default function ProductsView({ showcase, pageTitle, matchTitle }: { showcase: Showcase; pageTitle: string; matchTitle: string }) {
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
  const featuredProduct = findFeaturedProduct(savedProducts, matchTitle, showcase.title)
    ?? { _id: "fitness-cat", title: showcase.title, description: showcase.description };
  const otherProducts = savedProducts.filter(({ _id }) => _id !== featuredProduct._id);

  return (
    <main className={`${styles.page} custom-scrollbar-thin min-w-0 flex-1 overflow-y-auto`}>
      <div className={styles.pageContent}>
        <header className={styles.masthead}>
          <h1>{pageTitle}</h1>
          {otherProducts.length > 0 && <a href="#more-products">更多产品 <ArrowDown size={15} aria-hidden="true" /></a>}
        </header>
        <FitnessCatShowcase product={featuredProduct} showcase={showcase} />
        {otherProducts.length > 0 && (
          <section id="more-products" className={styles.moreProducts} aria-labelledby="more-products-title">
            <h2 id="more-products-title">更多产品</h2>
            <div className={styles.productGrid}>
              {otherProducts.map((product) => <ProductCard key={product._id} product={product} />)}
            </div>
          </section>
        )}
        {state.status === "error" && (
          <p role="status" className="mt-4 text-sm text-gray-600">后台产品暂时无法加载。</p>
        )}
      </div>
    </main>
  );
}
