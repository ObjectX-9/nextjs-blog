export const generationKinds = [
  { id: "prompt", name: "Prompt" },
  { id: "skill", name: "Skills" },
] as const;

export type GenerationSection = "image" | "video";
export type GenerationKind = (typeof generationKinds)[number]["id"];

export type GenerationEntryInput = {
  kind: GenerationKind;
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
