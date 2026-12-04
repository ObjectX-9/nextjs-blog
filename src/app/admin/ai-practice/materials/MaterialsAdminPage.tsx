import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { materialsAdminPath, materialsPath, resolveMaterialCategory, uncategorizedGeneration } from "@/app/ai-practice/generation";
import { getGenerationEntries, getMaterialsContent } from "@/lib/public-content";
import GenerationAdmin from "../GenerationAdmin";

export default async function MaterialsAdminPage({ categoryId }: { categoryId?: string }) {
  const { groups, values, generationCategories, materialSubcategories } = await getMaterialsContent();
  const categories = [...generationCategories, uncategorizedGeneration];
  const category = categoryId ? categories.find(({ id }) => id === categoryId) : undefined;
  if (categoryId && !category) notFound();

  const subcategories = category
    ? materialSubcategories.filter(({ parentId }) => parentId === category.id)
    : materialSubcategories;
  const entries = getGenerationEntries(groups, values);
  const settings = category ? [] : groups.filter(({ entry }) => !entry).map(({ fields, ...group }) => ({
    ...group,
    fields: fields.map((field) => ({ ...field, value: values[field.key] ?? "" })),
  }));
  const items = entries
    .filter((entry) => !category || resolveMaterialCategory(entry.categoryId, categories).id === category.id)
    .map(({ content, ...entry }) => entry);

  return (
    <div className="space-y-5">
      <div className="admin-page-heading">
        <h1>{category ? `${category.name}管理` : "AI 物料管理"}</h1>
        <Link href={materialsPath(categoryId)} className="admin-text-link inline-flex items-center gap-2">
          查看博客 <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
      </div>
      <nav aria-label="物料分类管理" className="flex flex-wrap gap-2">
        {[{ id: undefined, name: "全部物料" }, ...categories].map(({ id, name }) => (
          <Link key={id ?? "all"} href={materialsAdminPath(id)} aria-current={id === categoryId ? "page" : undefined}
            className="rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-muted aria-[current=page]:border-primary aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground">
            {name}
          </Link>
        ))}
      </nav>
      <GenerationAdmin key={categoryId ?? "all"} section="materials" materialCategory={category}
        initialEntries={items} initialCategories={generationCategories} initialSubcategories={subcategories} settings={settings} />
    </div>
  );
}
