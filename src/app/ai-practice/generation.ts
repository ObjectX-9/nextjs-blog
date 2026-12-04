export const generationKinds = [
  { id: "prompt", name: "Prompt" },
  { id: "skill", name: "Skills" },
] as const;

export type GenerationSection = "image" | "video" | "materials";
export type GenerationKind = (typeof generationKinds)[number]["id"];
export type GenerationCategory = { id: string; name: string };
export type MaterialSubcategory = GenerationCategory & { parentId: string };
export const uncategorizedGeneration = { id: "uncategorized", name: "未分类" };
export const materialCategories = [
  { id: "mobile-app", name: "移动端 App" },
  { id: "web-design", name: "网站设计" },
  { id: "motion", name: "微动效" },
] as const;

export function materialsPath(categoryId?: string) {
  return categoryId ? `/ai-materials/${encodeURIComponent(categoryId)}` : "/ai-materials";
}

export function materialsAdminPath(categoryId?: string) {
  const base = "/admin/ai-practice/materials";
  return categoryId ? `${base}/${encodeURIComponent(categoryId)}` : base;
}

export function resolveMaterialCategory(categoryId: string | undefined, categories: readonly GenerationCategory[]) {
  return categories.find(({ id }) => id === categoryId) ?? uncategorizedGeneration;
}

export function isMaterialVideo(url: string) {
  return /\.(mp4|webm)(?:[?#]|$)/i.test(url);
}

export type GenerationEntryInput = {
  kind: GenerationKind;
  categoryId?: string;
  subcategoryId?: string;
  title: string;
  summary: string;
  image: string;
  download: string;
  href: string;
  content: string;
};

export type GenerationArchive = { id: string; filename: string; readmePath: string; coverPath?: string };

export type GenerationEntry = GenerationEntryInput & { id: string; archive?: GenerationArchive };
export type GenerationListItem = Omit<GenerationEntry, "content">;

export function generationArchiveUrl(section: GenerationSection, entryId: string, archiveId: string) {
  return `/api/public-content/${section}/entries/${entryId}/archives/${archiveId}`;
}

export function generationArchiveImageUrl(section: GenerationSection, entryId: string, archiveId: string, path: string) {
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  return `${generationArchiveUrl(section, entryId, archiveId)}/images/${encodedPath}`;
}

export function getGenerationCover(section: GenerationSection, entry: GenerationListItem) {
  if (entry.image) return entry.image;
  if (!entry.archive?.coverPath) return undefined;
  return generationArchiveImageUrl(section, entry.id, entry.archive.id, entry.archive.coverPath);
}

export function getGenerationDownload(section: GenerationSection, entry: GenerationListItem) {
  return entry.archive
    ? `${generationArchiveUrl(section, entry.id, entry.archive.id)}/download`
    : entry.download || undefined;
}
