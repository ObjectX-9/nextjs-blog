import type { WorkSkill } from "@/config/work-skills";
import type { SkillBestPractices } from "@/lib/work-skills";
import { request } from "@/utils/request";

export type CatalogSkill = WorkSkill & {
  categoryId: string;
  bundled?: boolean;
  customCover?: boolean;
  priceFen?: number;
  purchasePending?: boolean;
  publicPreview?: string;
  bestPractices?: SkillBestPractices;
  demoVideoUrls?: string[];
  demoVideoUrl?: string;
  publishedForSale?: boolean;
};

export const skillCoverBackgrounds = ["#e8eff8", "#eee9f8", "#e5f1ec", "#f8ede5"];

export async function getCatalogSkills(signal?: AbortSignal): Promise<CatalogSkill[]> {
  const { data, success } = await request.getCached<CatalogSkill[]>("work-skills", { includeExamples: true }, { baseURL: "", signal });
  if (!success || !Array.isArray(data)) throw new Error("资源列表加载失败");
  return data;
}
