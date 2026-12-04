import { posix } from "node:path";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download } from "lucide-react";
import MarkdownRenderer from "@/components/customMdRender/LazyMarkdownRenderer";
import { Button } from "@/components/ui/button";
import CopyPromptButton from "@/components/CopyPromptButton";
import { skillAgentCommand } from "@/lib/skill-agent-command";
import { getSkillCollection, workSkillAssetUrl, workSkillId, workSkillsCollection } from "@/lib/work-skills";
import "@/styles/markdown.css";

export default async function SkillDetails({ id, href }: { id: string; href: string }) {
  const collection = await getSkillCollection(href);
  if (!collection) notFound();
  const skill = await (await workSkillsCollection()).findOne({
    _id: workSkillId(id),
    categoryId: { $in: collection.categories.map(({ id }) => id) },
    hidden: { $ne: true },
  }, {
    projection: { title: 1, description: 1, readme: 1, readmePath: 1, archiveVersion: 1 },
  });
  if (!skill) notFound();

  const { readme } = skill;
  const readmeDirectory = posix.dirname(skill.readmePath);
  const imageBasePath = workSkillAssetUrl(id, readmeDirectory === "." ? "" : `${readmeDirectory}/`, skill.archiveVersion);
  const downloadUrl = `/api/work-skills/${id}/download`;

  return (
    <main className="custom-scrollbar-thin h-dvh min-w-0 flex-1 overflow-y-auto overscroll-contain bg-white">
      <article className="blog-reading-column mx-auto max-w-4xl px-4 pb-24 pt-8 sm:px-6 sm:pt-16">
        <Link href={collection.href} className="mb-6 inline-flex max-w-full items-center gap-2 rounded-sm text-sm text-gray-600 [overflow-wrap:anywhere] hover:text-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500">
          <ArrowLeft size={16} className="shrink-0" aria-hidden="true" />
          返回{collection.title}
        </Link>
        <header className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b border-gray-200 pb-6">
          <div className="min-w-0 [overflow-wrap:anywhere]">
            <h1 className="text-2xl font-bold sm:text-3xl">{skill.title}</h1>
            <p className="mt-2 text-gray-600">{skill.description}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <CopyPromptButton text={skillAgentCommand(id, skill.title)} label="复制执行指令" />
            <Button asChild size="sm" className="gap-2">
              <a href={downloadUrl} download>
                <Download size={16} aria-hidden="true" />
                下载 ZIP
              </a>
            </Button>
          </div>
        </header>
        <MarkdownRenderer key={skill.archiveVersion ?? id} content={readme} imageBasePath={imageBasePath} />
      </article>
    </main>
  );
}
