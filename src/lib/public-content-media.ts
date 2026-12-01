import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { Binary } from "mongodb";
import { getDb } from "@/lib/mongodb";

const contentTypes: Record<string, string> = {
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".zip": "application/zip",
};

async function mediaCollection() {
  return (await getDb()).collection<{ _id: string; data: Binary; contentType: string }>("publicContentMedia");
}

export async function seedPublicContentMedia(path: string) {
  const contentType = contentTypes[extname(path)];
  if (!contentType) throw new Error(`Unsupported public content media: ${path}`);
  const collection = await mediaCollection();
  if (!await collection.findOne({ _id: path }, { projection: { _id: 1 } })) {
    const data = new Binary(await readFile(join(process.cwd(), "public", path.slice(1))));
    await collection.updateOne({ _id: path }, { $setOnInsert: { data, contentType } }, { upsert: true });
  }
  return `/api/public-content/media${path}`;
}

export async function getPublicContentMedia(path: string) {
  return (await mediaCollection()).findOne({ _id: path });
}
