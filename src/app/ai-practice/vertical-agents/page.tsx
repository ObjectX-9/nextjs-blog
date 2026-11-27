import { readFile } from "node:fs/promises";
import { join } from "node:path";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import MarkdownRenderer from "@/components/customMdRender/LazyMarkdownRenderer";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import coachPoster from "../../../../public/products/fitness-cat-ai-coach.webp";
import styles from "@/app/products/products.module.css";

export default async function VerticalAgentsPage() {
  const directory = join(process.cwd(), "public", "ai-practice");
  const [content, examples] = await Promise.all([
    readFile(join(directory, "vertical-agents.md"), "utf8"),
    readFile(join(directory, "vertical-agent-examples.md"), "utf8"),
  ]);

  return (
    <main className={`${styles.page} custom-scrollbar-thin min-w-0 flex-1 overflow-y-auto bg-white`}>
      <div className={`${styles.pageContent} mx-auto max-w-5xl px-4 pb-24 sm:px-6 lg:pb-16`}>
        <PageHeader title="垂类 Agent 开发" showShare={false} />
        <article className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
          <header className="flex flex-col items-start gap-5 px-5 py-6 sm:flex-row sm:items-end sm:justify-between sm:px-9 sm:py-8">
            <div className="min-w-0">
              <h2 className={styles.title}>AI 教练肥特</h2>
              <p className="mt-2 text-sm text-gray-700 sm:text-base">健身猫里的训练、饮食和恢复助手。</p>
            </div>
            <Button asChild className="min-h-11 shrink-0 gap-3 rounded-full bg-black px-5 hover:bg-gray-800">
              <a href="https://fitnesscat.net/" target="_blank" rel="noopener noreferrer">
                体验健身猫
                <ArrowUpRight size={16} aria-hidden="true" />
              </a>
            </Button>
          </header>
          <div data-screen="coach" className={`${styles.preview} mx-3 mb-3 overflow-hidden rounded-xl`}>
            <div className={`${styles.previewText} flex min-w-0 flex-col justify-center px-5 sm:px-8`}>
              <MarkdownRenderer content={content} />
            </div>
            <div className={`${styles.devices} h-80 sm:h-96 md:h-[26rem]`}>
              <div className={`${styles.device} ${styles.frontDevice}`}>
                <div className={styles.deviceScreen}>
                  <Image src={coachPoster} alt="健身猫中向 AI 教练肥特提问的聊天界面" fill sizes="180px" className="object-cover" />
                </div>
              </div>
            </div>
          </div>
        </article>
        <section aria-labelledby="vertical-agent-examples" className="mt-6 rounded-2xl border border-gray-200 p-5 sm:p-9">
          <h2 id="vertical-agent-examples" className="mb-4 text-xl font-semibold">垂类 Agent 演示案例</h2>
          <MarkdownRenderer content={examples} />
        </section>
      </div>
    </main>
  );
}
