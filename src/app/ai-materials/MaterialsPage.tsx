import { notFound } from "next/navigation";
import { resolveMaterialCategory, uncategorizedGeneration } from "@/app/ai-practice/generation";
import { getGenerationEntries, getMaterialsContent } from "@/lib/public-content";
import MaterialsGallery, { type Material } from "./MaterialsGallery";
import { materialExamples } from "./material-examples";

const sectionDescriptions: Record<string, string> = {
  "mobile-app": "收录移动端 App 的界面设计与交互参考，附可复制的 Prompt。",
  "web-design": "浏览网站的页面布局和视觉设计参考，复制 Prompt 复用。",
  motion: "体验按钮反馈、切换和展开等微交互，附可复制的 Prompt。",
};

export default async function MaterialsPage({ categoryId }: { categoryId?: string }) {
  const { groups, values, generationCategories, materialSubcategories } = await getMaterialsContent();
  const categories = [
    ...generationCategories,
    uncategorizedGeneration,
  ];
  const selected = categoryId ? categories.find(({ id }) => id === categoryId) : undefined;
  if (categoryId && !selected) notFound();

  const subcategories = materialSubcategories.filter(({ parentId }) => parentId === categoryId);
  const counts = new Map<string, number>();
  const materials: Material[] = getGenerationEntries(groups, values).flatMap((entry) => {
    if (!entry.content.trim()) return [];

    const { id: category, name: categoryName } = resolveMaterialCategory(entry.categoryId, categories);
    counts.set(category, (counts.get(category) ?? 0) + 1);
    if (categoryId && categoryId !== category) return [];

    const { id, title, summary, image, href, download, content, subcategoryId } = entry;
    return [{ id, title, summary, image, href, download, content, category, categoryName, subcategoryId }];
  });
  for (const { id, category, group, title, summary, prompt } of materialExamples) {
    const categoryName = categories.find((item) => item.id === category)?.name;
    if (!categoryName || (categoryId && categoryId !== category)) continue;

    counts.set(category, (counts.get(category) ?? 0) + 1);
    const existingGroup = subcategories.find(({ name }) => name === group.name);
    const subcategoryId = existingGroup?.id ?? `example-${category}-${group.id}`;
    if (categoryId && !existingGroup) {
      subcategories.push({ id: subcategoryId, name: group.name, parentId: category });
    }
    materials.push({
      id: `example-${id}`, exampleId: id, category, categoryName, subcategoryId, title, summary,
      content: prompt, image: "", href: "", download: "",
    });
  }
  const overviewCategories = categoryId ? [] : categories
    .filter(({ id }) => id !== uncategorizedGeneration.id || counts.has(id))
    .map(({ id, name }) => ({ id, name, count: counts.get(id) ?? 0 }));

  return <MaterialsGallery
    key={categoryId ?? "all"}
    title={selected?.name ?? "全部物料"}
    sectionTitle={selected?.name ?? values.title}
    description={selected ? sectionDescriptions[selected.id] ?? "" : values.description}
    categoryId={categoryId}
    overviewCategories={overviewCategories}
    subcategories={subcategories}
    materials={materials}
  />;
}
