import { readFile } from "node:fs/promises";
import { join, posix } from "node:path";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download } from "lucide-react";
import { ObjectId } from "mongodb";
import MarkdownRenderer from "@/components/customMdRender/LazyMarkdownRenderer";
import { Button } from "@/components/ui/button";
import type { SkillCollectionConfig } from "@/config/work-skills";
import { workSkillAssetUrl, workSkillsCollection } from "@/lib/work-skills";

export default async function SkillDetails({ id, collection }: { id: string; collection: SkillCollectionConfig }) {
  const example = collection.categories.flatMap(({ skills }) => skills).find((skill) => skill.id === id);
  const uploaded = !example && ObjectId.isValid(id)
    ? await (await workSkillsCollection()).findOne({
        _id: new ObjectId(id),
        categoryId: { $in: collection.categories.map((category) => category.id) },
      }, {
        projection: { title: 1, description: 1, readme: 1, readmePath: 1 },
      })
    : null;
  const skill = example ?? uploaded;
  if (!skill) notFound();

  const readme = uploaded?.readme ?? await readFile(join(process.cwd(), "public", collection.href.slice(1), id, "README.md"), "utf8");
  const readmeDirectory = uploaded ? posix.dirname(uploaded.readmePath) : ".";
  const imageBasePath = uploaded
    ? workSkillAssetUrl(id, readmeDirectory === "." ? "" : `${readmeDirectory}/`)
    : `${collection.href}/${id}/`;
  const bundledZip = collection.defaultExampleAssets ? `${collection.href}/${id}/${id}.zip` : undefined;
  const downloadUrl = uploaded ? `/api/work-skills/${id}/download` : example?.downloadUrl ?? bundledZip;

  return (
    <main className="custom-scrollbar-thin h-screen min-w-0 flex-1 overflow-y-auto bg-white">
      <article className="mx-auto max-w-4xl px-4 pb-24 pt-8 sm:px-6 sm:pt-16">
        <Link href={collection.href} className="mb-6 inline-flex items-center gap-2 text-sm text-gray-600 hover:text-black">
          <ArrowLeft size={16} aria-hidden="true" />
          返回{collection.title}
        </Link>
        <header className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b border-gray-200 pb-6">
          <div className="min-w-0">
            <h1 className="break-words text-2xl font-bold sm:text-3xl">{skill.title}</h1>
            <p className="mt-2 break-words text-gray-600">{skill.description}</p>
          </div>
          {downloadUrl && (
            <Button asChild className="gap-2">
              <a href={downloadUrl} download>
                <Download size={16} aria-hidden="true" />
                下载 ZIP
              </a>
            </Button>
          )}
        </header>
        <MarkdownRenderer key={id} content={readme} imageBasePath={imageBasePath} />
      </article>
    </main>
  );
}
