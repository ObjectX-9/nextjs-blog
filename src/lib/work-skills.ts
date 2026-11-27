import { Binary, ObjectId } from "mongodb";
import { getDb } from "@/lib/mongodb";

interface UploadedSkill {
  _id?: ObjectId;
  title: string;
  description: string;
  categoryId: string;
  readme: string;
  readmePath: string;
  coverPath?: string;
  filename: string;
  archive: Binary;
  createdAt: Date;
}

export async function workSkillsCollection() {
  return (await getDb()).collection<UploadedSkill>("workSkills");
}

export function workSkillAssetUrl(id: string, path = "") {
  return `/api/work-skills/${id}/assets/${path.split("/").map(encodeURIComponent).join("/")}`;
}
