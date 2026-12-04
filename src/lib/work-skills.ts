import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { Binary, ObjectId } from "mongodb";
import { getDb } from "@/lib/mongodb";
import type { SkillCollectionConfig } from "@/config/work-skills";

type SkillMetadata = { title: string; description: string; categoryId: string };
type SkillId = ObjectId | string;
export type SkillCategory = { id: string; name: string };

type WorkSkillRecord = SkillMetadata & {
  _id?: SkillId;
  readme: string;
  readmePath: string;
  coverPath?: string;
  cover?: { version: string; bytes: Binary };
  filename: string;
  archive: Binary;
  archiveVersion?: string;
  createdAt: Date;
  bundled?: boolean;
  hidden?: boolean;
  order?: number;
};

export type SkillCollection = Omit<SkillCollectionConfig, "categories" | "defaultExampleAssets"> & {
  categories: SkillCategory[];
};

export async function workSkillsCollection() {
  return (await getDb()).collection<WorkSkillRecord>("workSkills");
}

export function workSkillId(id: string): SkillId {
  return ObjectId.isValid(id) ? new ObjectId(id) : id;
}

export function workSkillAssetUrl(id: string, path = "", archiveVersion?: string) {
  const versionedPath = archiveVersion ? `~${archiveVersion}/${path}` : path;
  return `/api/work-skills/${id}/assets/${versionedPath.split("/").map(encodeURIComponent).join("/")}`;
}

export const workSkillsListTag = "work-skills-list";

async function skillCatalogCollection() {
  return (await getDb()).collection<{ _id: string; collections: SkillCollection[] }>("skillCatalogs");
}

async function seedSkillCatalogs() {
  const { skillCollections } = await import("@/config/work-skills");
  const db = await getDb();
  const skills = await workSkillsCollection();
  const legacy = await db.collection<Partial<SkillMetadata> & { _id: string; hidden?: boolean }>("bundledSkillOverrides")
    .find().toArray();
  const overrides = new Map(legacy.map((item) => [item._id, item]));
  const entries = skillCollections.flatMap((collection) =>
    collection.categories.flatMap((category) =>
      category.skills.map((skill) => ({ ...skill, categoryId: category.id, href: collection.href })),
    ),
  );

  await Promise.all(entries.map(async ({ id, categoryId, title, description, href }, order) => {
    if (await skills.findOne({ _id: id }, { projection: { _id: 1 } })) return;
    const override = overrides.get(id);
    const directory = join(process.cwd(), "public", href.slice(1), id);
    const filename = `${id}.zip`;
    const [readme, archive] = await Promise.all([
      readFile(join(directory, "README.md"), "utf8"),
      readFile(join(directory, filename)),
    ]);
    await skills.updateOne({ _id: id }, { $setOnInsert: {
      title: override?.title ?? title,
      description: override?.description ?? description,
      categoryId: override?.categoryId ?? categoryId,
      hidden: override?.hidden ?? false,
      readme,
      readmePath: "README.md",
      coverPath: "cover.png",
      filename,
      archive: new Binary(archive),
      bundled: true,
      createdAt: new Date(),
      order,
    } }, { upsert: true });
  }));

  const collections: SkillCollection[] = skillCollections.map(({ href, title, description, categories }) => ({
    href, title, description, categories: categories.map(({ id, name }) => ({ id, name })),
  }));
  const catalog = await skillCatalogCollection();
  await catalog.updateOne({ _id: "collections" }, { $setOnInsert: { collections } }, { upsert: true });
}

let pendingSeed: Promise<void> | undefined;

export async function getSkillCollections(): Promise<SkillCollection[]> {
  const catalog = await skillCatalogCollection();
  const record = await catalog.findOne({ _id: "collections" });
  if (record) return record.collections;

  pendingSeed ??= seedSkillCatalogs().finally(() => { pendingSeed = undefined; });
  await pendingSeed;
  const seeded = await catalog.findOne({ _id: "collections" });
  if (!seeded) throw new Error("Skill collections could not be initialized");
  return seeded.collections;
}

export async function getSkillCollection(href: string) {
  return (await getSkillCollections()).find((collection) => collection.href === href);
}

export async function addSkillCategory(href: string, name: string) {
  if (!(await getSkillCollection(href))) return { status: "not-found" } as const;

  const category: SkillCategory = { id: `category-${new ObjectId().toHexString()}`, name };
  const catalog = await skillCatalogCollection();
  const result = await catalog.updateOne({
    _id: "collections",
    collections: { $elemMatch: { href, "categories.name": { $ne: name } } },
  }, {
    $push: { "collections.$.categories": category },
  }, { collation: { locale: "en", strength: 2 } });

  return result.modifiedCount ? { status: "created", category } as const : { status: "duplicate" } as const;
}

export async function readSkillMetadata(form: FormData | null): Promise<SkillMetadata | null> {
  const title = form?.get("title")?.toString().trim() ?? "";
  const description = form?.get("description")?.toString().trim() ?? "";
  const categoryId = form?.get("categoryId")?.toString() ?? "";
  if (!title || title.length > 80 || !description || description.length > 300) return null;

  const collections = await getSkillCollections();
  if (!collections.some(({ categories }) => categories.some(({ id }) => id === categoryId))) return null;
  return { title, description, categoryId };
}
