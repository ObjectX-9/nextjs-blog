import { posix } from "node:path";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowUpRight, Download, Film, ImageIcon } from "lucide-react";
import MarkdownRenderer from "@/components/customMdRender/LazyMarkdownRenderer";
import { Button } from "@/components/ui/button";
import CopyPromptButton from "@/components/CopyPromptButton";
import SkillBackLink from "@/components/SkillBackLink";
import SkillDemoVideos from "@/components/SkillDemoVideos";
import SkillProductCover from "@/components/SkillProductCover";
import SkillPurchase from "@/components/SkillPurchase";
import SkillUsageNotes from "@/components/SkillUsageNotes";
import SkillWechatSupport from "@/components/SkillWechatSupport";
import { getSkillDemoVideoUrls, parseSkillDemoVideo } from "@/lib/skill-product-media";
import { skillAgentCommand } from "@/lib/skill-agent-command";
import { buyerOwnsSkill, currentSkillBuyerContext } from "@/lib/skill-orders";
import { skillEmailLoginEnabled } from "@/lib/skill-buyer-auth";
import { skillZpayConfig } from "@/lib/skill-zpay";
import { getSkillCollection, skillRequiresPurchase, workSkillAssetUrl, workSkillCoverUrl, workSkillId, workSkillsCollection } from "@/lib/work-skills";
import "@/styles/markdown.css";

export default async function SkillDetails({ id, href }: { id: string; href: string }) {
  const collection = await getSkillCollection(href);
  if (!collection) notFound();
  const isProduct = collection.href === "/vertical-skills";
  const skill = await (await workSkillsCollection()).findOne({
    _id: workSkillId(id),
    categoryId: { $in: collection.categories.map(({ id }) => id) },
    hidden: { $ne: true },
  }, {
    projection: {
      ...(!isProduct && { readme: 1, readmePath: 1 }),
      ...(isProduct && { bestPractices: 1 }),
      title: 1, description: 1, archiveVersion: 1, priceFen: 1, purchasePending: 1, publicPreview: 1, demoVideoUrls: 1, demoVideoUrl: 1,
      categoryId: 1, coverPath: 1, "cover.version": 1,
    },
  });
  if (!skill) notFound();

  const skillId = skill._id.toString();
  const priceFen = skill.priceFen ?? 0;
  const requiresPurchase = skillRequiresPurchase(skill);
  const buyer = requiresPurchase ? await currentSkillBuyerContext() : null;
  const purchased = buyer && await buyerOwnsSkill(skillId, buyer);
  const showPurchase = !skill.purchasePending && priceFen > 0 && !purchased;
  const showSidebar = priceFen > 0;
  const showReadme = !isProduct && !requiresPurchase;
  const readmeDirectory = showReadme ? posix.dirname(skill.readmePath) : ".";
  const imageBasePath = workSkillAssetUrl(skillId, readmeDirectory === "." ? "" : `${readmeDirectory}/`, skill.archiveVersion);
  const downloadUrl = `/api/work-skills/${skillId}/download`;

  const category = collection.categories.find(({ id }) => id === skill.categoryId);
  const productIntroduction = skill.publicPreview?.trim();
  const practiceItems = [
    {
      label: "生图工具",
      content: skill.bestPractices?.image?.trim(),
      icon: ImageIcon,
      colors: {
        card: "border-teal-200 bg-teal-50",
        icon: "bg-teal-100 text-teal-800",
        label: "text-teal-800",
        divider: "border-teal-200/70",
        link: "border-teal-200 text-teal-900 hover:border-teal-300 hover:bg-teal-100 focus-visible:outline-teal-700",
      },
      guide: {
        tool: /\bImageGen\b/i,
        name: "ImageGen",
        href: "https://openai.com/academy/image-generation/",
      },
    },
    {
      label: "生视频模型",
      content: skill.bestPractices?.video?.trim(),
      icon: Film,
      colors: {
        card: "border-violet-200 bg-violet-50",
        icon: "bg-violet-100 text-violet-800",
        label: "text-violet-800",
        divider: "border-violet-200/70",
        link: "border-violet-200 text-violet-900 hover:border-violet-300 hover:bg-violet-100 focus-visible:outline-violet-700",
      },
      guide: {
        tool: /(?:\bWan|万相)\s*3\.0\b/i,
        name: "万相 Wan 3.0",
        href: "https://help.aliyun.com/zh/model-studio/wan3-video-generation-guide",
      },
    },
  ].filter(({ content }) => content);
  const hasExpandedIntroduction = Boolean(productIntroduction && productIntroduction !== skill.description.trim());
  const coverUrl = workSkillCoverUrl(skillId, skill);
  const demoVideos = isProduct ? getSkillDemoVideoUrls(skill).flatMap((url) => {
    const video = parseSkillDemoVideo(url);
    return video ? [video] : [];
  }) : [];

  return (
    <main className="custom-scrollbar-thin h-dvh min-w-0 flex-1 overflow-y-auto overscroll-contain bg-white">
      <article className={`mx-auto px-4 pb-24 pt-8 sm:px-6 sm:pt-16 ${showSidebar ? "max-w-6xl" : "blog-reading-column max-w-4xl"}`}>
        <SkillBackLink href={collection.href} label={`返回${collection.title}`} className="mb-5" />
        <header className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b border-gray-200 pb-6">
          <div className="min-w-0 [overflow-wrap:anywhere]">
            {isProduct && category && <p className="mb-2 text-sm font-medium text-zinc-600">{category.name}</p>}
            <h1 className={isProduct ? "text-3xl font-semibold tracking-tight sm:text-4xl" : "text-2xl font-bold sm:text-3xl"}>{skill.title}</h1>
            {!isProduct && <p className="mt-2 text-gray-600">{skill.description}</p>}
          </div>
          {skill.purchasePending && !purchased && <span className="rounded-full border border-zinc-200 px-3 py-1.5 text-sm text-zinc-600">暂未开放购买</span>}
          {(!requiresPurchase || purchased) && <div className="flex flex-wrap items-center gap-2">
            {purchased && <span className="text-sm font-medium text-green-800">已购买 · 永久</span>}
            <CopyPromptButton text={skillAgentCommand(skillId, skill.title, requiresPurchase)} label="复制执行指令" />
            <Button asChild size="sm" className="gap-2">
              <a href={downloadUrl} download>
                <Download size={16} aria-hidden="true" />
                下载 ZIP
              </a>
            </Button>
          </div>}
        </header>
        <div className={showSidebar ? "grid gap-6 xl:grid-cols-[minmax(0,1fr)_19rem]" : undefined}>
          {showSidebar && (
            <aside className="min-w-0 space-y-4 self-start xl:sticky xl:top-6 xl:col-start-2 xl:row-start-1">
              {showPurchase && (
                <SkillPurchase key={skillId} skillId={skillId} priceFen={priceFen} enabled={Boolean(skillZpayConfig())}
                  emailEnabled={skillEmailLoginEnabled()} email={buyer?.account?.email} />
              )}
              <SkillWechatSupport />
            </aside>
          )}
          <div className={`min-w-0 space-y-6 ${showSidebar ? "xl:col-start-1 xl:row-start-1" : ""}`}>
            {demoVideos.length > 0 && (
              <SkillDemoVideos key={skillId} title={skill.title} videos={demoVideos} poster={coverUrl} />
            )}
            {isProduct && (
              <section aria-labelledby="skill-introduction" className="space-y-5 rounded-3xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-6">
                <div className="flex flex-wrap items-start gap-5 sm:gap-6">
                  <div className="min-w-0 flex-1 basis-64">
                    <SkillProductCover src={coverUrl} bare sizes="(min-width: 1024px) 420px, calc(100vw - 68px)" />
                  </div>
                  <div className="min-w-0 flex-[1.25] basis-72 py-1">
                    <h2 id="skill-introduction" className="text-lg font-semibold tracking-tight text-zinc-950">产品介绍</h2>
                    <p className="mt-2.5 whitespace-pre-wrap text-sm leading-7 text-zinc-700 [overflow-wrap:anywhere]">{skill.description}</p>
                  </div>
                </div>
                <section id="skill-usage" tabIndex={-1} aria-labelledby="skill-usage-title"
                  className="scroll-mt-6 space-y-3 rounded-2xl border border-amber-200 bg-amber-50/60 p-4 sm:p-5">
                  <h3 id="skill-usage-title" className="flex items-center gap-2 text-base font-semibold text-amber-950">
                    <AlertTriangle size={18} className="shrink-0 text-amber-700" aria-hidden="true" />
                    {requiresPurchase ? "购买与使用须知" : "使用须知"}
                  </h3>
                  <SkillUsageNotes paid={requiresPurchase} />
                </section>
                {hasExpandedIntroduction && productIntroduction && (
                  <div className="border-t border-zinc-100 pt-5 [&_img]:max-h-[36rem] [&_img]:max-w-full [&_img]:rounded-xl [&_img]:object-contain">
                    <MarkdownRenderer content={productIntroduction} />
                  </div>
                )}
              </section>
            )}
            {isProduct && practiceItems.length > 0 && (
              <section aria-labelledby="skill-best-practices" className="space-y-3.5 rounded-3xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-6">
                <h2 id="skill-best-practices" className="text-lg font-semibold tracking-tight text-zinc-950">最佳实践</h2>
                <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))] gap-3.5">
                  {practiceItems.map(({ label, content, icon: Icon, colors, guide }) => {
                    const hasGuide = Boolean(content && guide.tool.test(content));
                    return (
                      <div key={label} className={`flex min-w-0 flex-col rounded-2xl border p-4 sm:p-5 ${colors.card}`}>
                        <dt className="flex items-center gap-3">
                          <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${colors.icon}`}>
                            <Icon size={18} aria-hidden="true" />
                          </span>
                          <span className="min-w-0">
                            {hasGuide && <span className={`block text-xs font-medium ${colors.label}`}>{label}</span>}
                            <span className="block text-base font-semibold tracking-tight text-zinc-950">{hasGuide ? guide.name : label}</span>
                          </span>
                        </dt>
                        <dd className="mt-3 flex flex-1 flex-col gap-4">
                          <p className="flex-1 whitespace-pre-wrap text-sm leading-6 text-zinc-700 [overflow-wrap:anywhere]">{content}</p>
                          {hasGuide && (
                            <div className={`border-t pt-3 ${colors.divider}`}>
                              <a href={guide.href} target="_blank" rel="noopener noreferrer" aria-label={`${guide.name} 官方指南（在新标签页打开）`}
                                className={`inline-flex min-h-9 items-center gap-2 rounded-full border bg-white px-3 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${colors.link}`}>
                                官方指南
                                <ArrowUpRight size={14} aria-hidden="true" />
                              </a>
                            </div>
                          )}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              </section>
            )}
            {showReadme && <MarkdownRenderer key={skill.archiveVersion ?? id} content={skill.readme} imageBasePath={imageBasePath} />}
          </div>
        </div>
      </article>
    </main>
  );
}
