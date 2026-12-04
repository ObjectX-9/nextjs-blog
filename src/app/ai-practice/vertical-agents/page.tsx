import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import MarkdownRenderer from "@/components/customMdRender/LazyMarkdownRenderer";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { getContentValues } from "@/lib/public-content";
import styles from "./vertical-agents.module.css";

export const dynamic = "force-dynamic";

export default async function VerticalAgentsPage() {
  const { pageTitle, title, description, url, linkLabel, image, imageAlt, content, examplesTitle, examples } =
    await getContentValues("vertical-agents");

  return (
    <main className="custom-scrollbar-thin h-dvh min-w-0 flex-1 overflow-y-auto bg-white">
      <div className={`${styles.pageContent} blog-content-gutter`}>
        <PageHeader title={pageTitle} showShare={false} />
        <article className="blog-glass-card overflow-hidden rounded-2xl border border-gray-200 bg-white">
          <header className={`${styles.cardHeader} flex flex-wrap items-end justify-between gap-4`}>
            <div className="min-w-0">
              <h2 className={styles.title}>{title}</h2>
              <p className="mt-2 text-sm text-gray-700 sm:text-base">{description}</p>
            </div>
            <Button asChild className="min-h-11 shrink-0 gap-3 rounded-full bg-black px-5 hover:bg-gray-800">
              <a href={url} target="_blank" rel="noopener noreferrer">
                {linkLabel}
                <ArrowUpRight size={16} aria-hidden="true" />
              </a>
            </Button>
          </header>
          <div className={styles.showcase}>
            <div className={styles.markdown}>
              <MarkdownRenderer content={content} />
            </div>
            <div className={styles.preview}>
              <div className={styles.device}>
                <div className={styles.deviceScreen}>
                  <Image src={image} alt={imageAlt} fill unoptimized sizes="220px" className="object-contain" />
                </div>
              </div>
            </div>
          </div>
        </article>
        <section aria-labelledby="vertical-agent-examples" className={`${styles.cardHeader} blog-glass-card mt-6 rounded-2xl border border-gray-200`}>
          <h2 id="vertical-agent-examples" className="mb-4 text-xl font-semibold">{examplesTitle}</h2>
          <div className={styles.markdown}>
            <MarkdownRenderer content={examples} />
          </div>
        </section>
      </div>
    </main>
  );
}
