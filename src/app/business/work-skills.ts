import type { WorkSkill } from "@/config/work-skills";
import { request } from "@/utils/request";

export type CatalogSkill = WorkSkill & { categoryId: string; bundled?: boolean; customCover?: boolean };

export async function getCatalogSkills(signal?: AbortSignal): Promise<CatalogSkill[]> {
  const { data } = await request.getCached<CatalogSkill[]>("work-skills", { includeExamples: true }, { baseURL: "", signal });
  return data;
}
