import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { materialCategories, uncategorizedGeneration, type GenerationArchive, type GenerationCategory, type GenerationEntry, type GenerationEntryInput, type GenerationKind, type GenerationSection, type MaterialSubcategory } from "@/app/ai-practice/generation";
import { getDb } from "@/lib/mongodb";
import { seedPublicContentMedia } from "@/lib/public-content-media";

export type ContentField = {
  key: string;
  label: string;
  value: string;
  type?: "textarea" | "markdown" | "url";
  optional?: boolean;
};

type ContentEntry =
  | { role: "note-topic"; id: string; sourceName: string }
  | { role: "note"; id: string; topicId: string }
  | { role: "generation"; id: string; kind: GenerationKind; categoryId?: string; subcategoryId?: string; archive?: GenerationArchive }
  | { role: "product-screen"; id: string };

export type ContentGroup = { title: string; fields: ContentField[]; entry?: ContentEntry };
type ContentSchema = Omit<ContentGroup, "fields"> & { fields: Omit<ContentField, "value">[] };

// Material categories use UUIDs. Earlier project imports used MongoDB ObjectIds.
const materialSubcategoryId = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

const field = (key: string, label: string, value: string, options?: Pick<ContentField, "type" | "optional">): ContentField =>
  ({ key, label, value, ...options });

async function markdown(key: string, label: string, ...path: string[]) {
  return field(key, label, await readFile(join(process.cwd(), "public", ...path), "utf8"), { type: "markdown" });
}

const contentSeeds = {
  "vertical-agents": async (): Promise<ContentGroup[]> => [
    {
      title: "垂类 Agent 开发",
      fields: [
        field("pageTitle", "页面标题", "垂类 Agent 开发"),
        field("title", "展示标题", "AI 教练肥特"),
        field("description", "简介", "健身猫里的训练、饮食和恢复助手。", { type: "textarea" }),
        field("linkLabel", "按钮文案", "体验健身猫"),
        field("url", "体验链接", "https://fitnesscat.net/", { type: "url" }),
        field("image", "截图地址", "/products/fitness-cat-ai-coach.webp", { type: "url" }),
        field("imageAlt", "截图说明", "健身猫中向 AI 教练肥特提问的聊天界面"),
        await markdown("content", "展示正文", "ai-practice", "vertical-agents.md"),
        field("examplesTitle", "演示案例标题", "垂类 Agent 演示案例"),
        await markdown("examples", "演示案例正文", "ai-practice", "vertical-agent-examples.md"),
      ],
    },
  ],
  "agent-notes": async (): Promise<ContentGroup[]> => {
    const { agentNoteExamples, agentNoteTopics } = await import("@/app/agent-notes/examples");
    return [
      {
        title: "页面信息",
        fields: [
          field("title", "页面标题", "Agent 开发笔记"),
          field("examplesTitle", "示例区标题", "示例笔记"),
          field("categoryPrefix", "文章分类前缀", "Agent"),
        ],
      },
      ...agentNoteTopics.map((topic): ContentGroup => ({
        title: topic.name,
        entry: { role: "note-topic", id: topic.id, sourceName: topic.name },
        fields: [
          field(`${topic.id}-name`, "专题名称", topic.name),
          field(`${topic.id}-description`, "专题说明", topic.description),
        ],
      })),
      ...await Promise.all(agentNoteExamples.map(async (note): Promise<ContentGroup> => ({
        title: note.title,
        entry: { role: "note", id: note.id, topicId: note.topicId },
        fields: [
          field(`${note.id}-title`, "标题", note.title),
          field(`${note.id}-summary`, "摘要", note.summary, { type: "textarea" }),
          await markdown(`${note.id}-content`, "笔记正文", "agent-notes", `${note.id}.md`),
        ],
      }))),
    ];
  },
  image: () => generationGroups("image"),
  video: () => generationGroups("video"),
  materials: async (): Promise<ContentGroup[]> => [{
    title: "AI 物料",
    fields: [
      field("title", "页面标题", "AI 物料"),
      field("description", "页面说明", "收录可预览的设计参考，并附上可直接复制使用的 Prompt。", { type: "textarea" }),
    ],
  }],
  "fitness-cat": async (): Promise<ContentGroup[]> => [
    {
      title: "健身猫展示",
      fields: [
        field("pageTitle", "页面标题", "我的产品"),
        field("matchTitle", "关联的后台产品名称", "健身猫"),
        field("title", "默认产品名称", "健身猫"),
        field("description", "默认简介", "用健身猫安排力量和有氧训练、记录饮食与训练进展，也能和 AI 教练肥特聊动作、训练和恢复。", { type: "textarea" }),
        field("linkLabel", "按钮文案", "体验健身猫"),
        field("url", "体验链接", "https://fitnesscat.net/", { type: "url" }),
        field("imageAlt", "截图说明", "健身猫产品截图"),
        field("customLabel", "后台产品封面的标签", "产品截图"),
      ],
    },
    {
      title: "训练计划",
      entry: { role: "product-screen", id: "training" },
      fields: [
        field("training-label", "标签", "训练计划"),
        field("training-description", "说明", "把力量和有氧编排进同一周训练计划，按训练日查看动作。", { type: "textarea" }),
        field("training-imageAlt", "截图替代文本", "健身猫训练计划界面"),
        field("training-image", "截图地址", "/products/fitness-cat-training.webp", { type: "url" }),
        field("training-gif", "动图地址", "/products/fitness-cat-training.gif", { type: "url", optional: true }),
      ],
    },
    {
      title: "AI 教练",
      entry: { role: "product-screen", id: "coach" },
      fields: [
        field("coach-label", "标签", "AI 教练"),
        field("coach-description", "说明", "动作怎么做、今天怎么练，可以直接问 AI 教练肥特。", { type: "textarea" }),
        field("coach-imageAlt", "截图替代文本", "健身猫AI 教练界面"),
        field("coach-image", "截图地址", "/products/fitness-cat-ai-coach.webp", { type: "url" }),
      ],
    },
    {
      title: "进展记录",
      entry: { role: "product-screen", id: "progress" },
      fields: [
        field("progress-label", "标签", "进展记录"),
        field("progress-description", "说明", "回看训练次数、时长和连续打卡，也能查看饮食记录。", { type: "textarea" }),
        field("progress-imageAlt", "截图替代文本", "健身猫进展记录界面"),
        field("progress-image", "截图地址", "/products/fitness-cat-progress.webp", { type: "url" }),
      ],
    },
  ],
};

async function generationGroups(id: string): Promise<ContentGroup[]> {
  const { generationTopics } = await import("@/config/ai-practice");
  const topic = generationTopics.find((item) => item.id === id)!;
  return [
    {
      title: topic.title,
      fields: [
        field("title", "页面标题", topic.title),
        field("description", "页面说明", topic.description, { type: "textarea" }),
      ],
    },
    ...await Promise.all(topic.entries.map(async (entry) => {
      const content = entry.href ? "" : await readFile(join(process.cwd(), "public", "ai-practice", topic.id, `${entry.id}.md`), "utf8");
      return generationGroup(entry.id, {
        kind: entry.kind, title: entry.title, summary: entry.summary, content,
        image: entry.imageUrl ?? "", download: entry.downloadUrl ?? "", href: entry.href ?? "",
      });
    })),
  ];
}

function generationGroup(id: string, entry: GenerationEntryInput, archive?: GenerationArchive): ContentGroup {
  return {
    title: entry.title,
    entry: {
      role: "generation", id, kind: entry.kind,
      ...(entry.categoryId && { categoryId: entry.categoryId }),
      ...(entry.subcategoryId && { subcategoryId: entry.subcategoryId }),
      ...(archive && { archive }),
    },
    fields: [
      field(`${id}-title`, "标题", entry.title),
      field(`${id}-summary`, "摘要", entry.summary, { type: "textarea" }),
      field(`${id}-image`, "封面地址", entry.image, { type: "url", optional: true }),
      field(`${id}-download`, "下载地址", entry.download, { type: "url", optional: true }),
      field(`${id}-href`, "外部链接", entry.href, { type: "url", optional: true }),
      field(`${id}-content`, "正文", entry.content, { type: "markdown", optional: true }),
    ],
  };
}

export function getGenerationEntries(groups: ContentSchema[], values: Record<string, string>): GenerationEntry[] {
  return groups.flatMap(({ entry }) => {
    if (entry?.role !== "generation") return [];
    const { id, kind, categoryId, subcategoryId, archive } = entry;
    return [{
      id, kind, categoryId, archive,
      subcategoryId: subcategoryId && materialSubcategoryId.test(subcategoryId) ? subcategoryId : undefined,
      title: values[`${id}-title`] ?? "",
      summary: values[`${id}-summary`] ?? "",
      image: values[`${id}-image`] ?? "",
      download: values[`${id}-download`] ?? "",
      href: values[`${id}-href`] ?? "",
      content: values[`${id}-content`] ?? "",
    }];
  });
}

export type ContentSection = keyof typeof contentSeeds;

export function isContentSection(section: string): section is ContentSection {
  return Object.prototype.hasOwnProperty.call(contentSeeds, section);
}

export function isGenerationSection(section: string): section is GenerationSection {
  return section === "image" || section === "video" || section === "materials";
}

type ContentRecord = {
  _id: ContentSection;
  groups?: ContentSchema[];
  values: Record<string, string>;
  generationCategories?: GenerationCategory[];
  materialSubcategories?: MaterialSubcategory[];
};

async function contentCollection() {
  return (await getDb()).collection<ContentRecord>("publicContent");
}

async function seedSection(section: ContentSection) {
  const groups = await contentSeeds[section]();
  const fields = groups.flatMap((group) => group.fields);
  const mediaPaths = [...new Set(fields.filter(({ type, value }) =>
    type === "url" && /^\/(ai-practice|products)\//.test(value),
  ).map(({ value }) => value))];
  const media = await Promise.all(mediaPaths.map(async (path) => [path, await seedPublicContentMedia(path)] as const));
  const defaults = Object.fromEntries(fields.map(({ key, value }) => [key, value]));
  const schema = groups.map(({ fields, ...group }) => ({
    ...group,
    fields: fields.map(({ value, ...definition }) => definition),
  }));
  return { defaults, media, schema };
}

export async function getPublicContent(section: ContentSection) {
  const collection = await contentCollection();
  let record = await collection.findOne({ _id: section });
  if (record?.groups) return {
    groups: record.groups, values: record.values,
    generationCategories: record.generationCategories ?? [], materialSubcategories: record.materialSubcategories,
  };

  const { defaults, media, schema } = await seedSection(section);
  const assetUrls = new Map(media);
  const fieldTypes = new Map(schema.flatMap(({ fields }) => fields.map(({ key, type }) => [key, type] as const)));

  // Match the legacy values so an overlapping edit is carried into the migration.
  while (!record?.groups) {
    const values = { ...defaults, ...record?.values };
    const categories = section === "materials" && !record?.generationCategories
      ? { generationCategories: [...materialCategories] }
      : {};
    for (const [key, value] of Object.entries(values)) {
      const type = fieldTypes.get(key);
      if (type === "markdown") {
        values[key] = media.reduce((text, [from, to]) => text.replaceAll(`(${from})`, `(${to})`), value);
      } else if (type === "url") {
        values[key] = assetUrls.get(value) ?? value;
      }
    }
    if (record) {
      await collection.updateOne(
        { _id: section, groups: { $exists: false }, values: record.values },
        { $set: { groups: schema, values, ...categories } },
      );
    } else {
      await collection.updateOne({ _id: section }, { $setOnInsert: { groups: schema, values, ...categories } }, { upsert: true });
    }
    record = await collection.findOne({ _id: section });
  }
  return {
    groups: record.groups, values: record.values,
    generationCategories: record.generationCategories ?? [], materialSubcategories: record.materialSubcategories,
  };
}

export async function getMaterialsContent() {
  const { materialSubcategories = [], ...content } = await getPublicContent("materials");
  return {
    ...content,
    materialSubcategories: materialSubcategories.filter(({ id }) => materialSubcategoryId.test(id)),
  };
}

export async function saveMaterialSubcategory(parentId: string, name: string, id?: string) {
  const collection = await contentCollection();
  const category = { id: id ?? randomUUID(), parentId, name };
  const noDuplicate = {
    materialSubcategories: { $not: { $elemMatch: { parentId, name, id: { $regex: materialSubcategoryId, $ne: category.id } } } },
  };
  const collation = { locale: "en", strength: 2 };
  const result = id
    ? await collection.updateOne(
        { _id: "materials", $and: [noDuplicate, { materialSubcategories: { $elemMatch: { id, parentId } } }] },
        { $set: { "materialSubcategories.$[category].name": name } },
        { collation, arrayFilters: [{ "category.id": id, "category.parentId": parentId }] },
      )
    : await collection.updateOne({ _id: "materials", ...noDuplicate }, { $push: { materialSubcategories: category } }, { collation });
  return result.matchedCount ? category : null;
}

export async function deleteMaterialSubcategory(parentId: string, id: string) {
  const result = await (await contentCollection()).updateOne(
    {
      _id: "materials",
      materialSubcategories: { $elemMatch: { id, parentId } },
      "groups.entry.subcategoryId": { $ne: id },
    },
    { $pull: { materialSubcategories: { id, parentId } } },
  );
  return result.modifiedCount > 0;
}

export async function addGenerationCategory(section: GenerationSection, name: string) {
  await getPublicContent(section);
  const category = { id: randomUUID(), name };
  const result = await (await contentCollection()).updateOne(
    { _id: section, "generationCategories.name": { $ne: name } },
    { $push: { generationCategories: category } },
    { collation: { locale: "en", strength: 2 } },
  );
  return result.modifiedCount ? category : null;
}

export async function getContentGroups(section: ContentSection): Promise<ContentGroup[]> {
  const { groups, values } = await getPublicContent(section);
  return groups.map(({ fields, ...group }) => ({
    ...group,
    fields: fields.map((field) => ({ ...field, value: values[field.key] ?? "" })),
  }));
}

export async function getContentValues(section: ContentSection) {
  return (await getPublicContent(section)).values;
}

export async function saveContentValues(section: ContentSection, values: Record<string, string>) {
  const changes = Object.fromEntries(Object.entries(values).map(([key, value]) => [`values.${key}`, value]));
  await (await contentCollection()).updateOne({ _id: section }, { $set: changes });
}

function generationEntryMatch(id: string, archiveId?: string, previousCategory?: Pick<GenerationEntry, "categoryId">) {
  return {
    entry: { $exists: true },
    "entry.role": "generation",
    "entry.id": id,
    "entry.archive.id": archiveId ?? { $exists: false },
    ...(previousCategory && { "entry.categoryId": previousCategory.categoryId ?? { $exists: false } }),
  };
}

export async function saveGenerationEntry(section: GenerationSection, id: string, entry: GenerationEntryInput, options: {
  create: boolean;
  previousArchiveId?: string;
  previousCategory?: Pick<GenerationEntry, "categoryId">;
  archive?: GenerationArchive;
}) {
  const { create, previousArchiveId, previousCategory, archive } = options;
  const { fields, ...group } = generationGroup(id, entry, archive);
  const schema = { ...group, fields: fields.map(({ value, ...definition }) => definition) };
  const values = Object.fromEntries(fields.map(({ key, value }) => [`values.${key}`, value]));
  const collection = await contentCollection();
  const match = generationEntryMatch(id, previousArchiveId, previousCategory);
  const subcategoryMatch = section === "materials" && entry.subcategoryId
    ? { materialSubcategories: { $elemMatch: { id: entry.subcategoryId, parentId: entry.categoryId ?? uncategorizedGeneration.id } } }
    : {};

  const result = create
    ? await collection.updateOne(
        { _id: section, ...subcategoryMatch, groups: { $not: { $elemMatch: { "entry.id": id } } } },
        { $push: { groups: schema }, $set: values },
      )
    : await collection.updateOne(
        { _id: section, ...subcategoryMatch, groups: { $elemMatch: match } },
        { $set: { ...values, "groups.$[group]": schema } },
        { arrayFilters: [Object.fromEntries(Object.entries(match).map(([key, value]) => [`group.${key}`, value]))] },
      );
  return result.matchedCount > 0;
}

export async function deleteGenerationEntry(section: GenerationSection, id: string, archiveId?: string, previousCategory?: Pick<GenerationEntry, "categoryId">) {
  const collection = await contentCollection();
  const match = generationEntryMatch(id, archiveId, previousCategory);
  const values = Object.fromEntries(["title", "summary", "image", "download", "href", "content"].map((key) =>
    [`values.${id}-${key}`, "" as const],
  ));
  const result = await collection.updateOne(
    { _id: section, groups: { $elemMatch: match } },
    { $pull: { groups: match }, $unset: values },
  );
  return result.matchedCount > 0;
}

export async function hasGenerationArchive(section: GenerationSection, id: string, archiveId: string) {
  const collection = await contentCollection();
  return Boolean(await collection.findOne(
    { _id: section, groups: { $elemMatch: generationEntryMatch(id, archiveId) } },
    { projection: { _id: 1 } },
  ));
}
