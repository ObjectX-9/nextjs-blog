import type { WorkSkill } from "@/config/work-skills";
import { request } from "@/utils/request";

export type UploadedSkill = WorkSkill & { categoryId: string };

export async function getUploadedWorkSkills(signal?: AbortSignal): Promise<UploadedSkill[]> {
  const { data } = await request.getCached<UploadedSkill[]>("work-skills", undefined, { baseURL: "", signal });
  return data;
}
