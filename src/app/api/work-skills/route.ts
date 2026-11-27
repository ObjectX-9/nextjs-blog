import { Binary } from "mongodb";
import { revalidateTag, unstable_cache } from "next/cache";
import { NextResponse } from "next/server";
import { verticalSkillsConfig, workSkillsConfig } from "@/config/work-skills";
import { MAX_ARCHIVE_BYTES, readSkillArchive } from "@/lib/work-skill-archive";
import { workSkillAssetUrl, workSkillsCollection } from "@/lib/work-skills";
import { verifyAdmin } from "@/utils/auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const workSkillsListTag = "work-skills-list";

const getWorkSkillsList = unstable_cache(async () => {
  const collection = await workSkillsCollection();
  const skills = await collection.find({}, {
    projection: { title: 1, description: 1, categoryId: 1, coverPath: 1 },
  }).sort({ createdAt: -1 }).toArray();

  return skills.map(({ _id, title, description, categoryId, coverPath }) => ({
    id: _id.toHexString(), title, description, categoryId,
    imageUrl: coverPath ? workSkillAssetUrl(_id.toHexString(), coverPath) : undefined,
  }));
}, [workSkillsListTag], { tags: [workSkillsListTag], revalidate: 30 });

export async function GET() {
  return NextResponse.json(await getWorkSkillsList());
}

export async function POST(request: Request) {
  if (!(await verifyAdmin())) return NextResponse.json({ error: "需要管理员权限" }, { status: 401 });

  const length = Number(request.headers.get("content-length"));
  if (length > MAX_ARCHIVE_BYTES + 64 * 1024) {
    return NextResponse.json({ error: "ZIP 文件不能超过 8 MB" }, { status: 413 });
  }

  const form = await request.formData().catch(() => null);
  const title = form?.get("title")?.toString().trim() ?? "";
  const description = form?.get("description")?.toString().trim() ?? "";
  const categoryId = form?.get("categoryId")?.toString() ?? "";
  const file = form?.get("file");
  const categories = [...workSkillsConfig.categories, ...verticalSkillsConfig.categories];
  if (!title || title.length > 80 || !description || description.length > 300 ||
      !categories.some(({ id }) => id === categoryId)) {
    return NextResponse.json({ error: "请填写名称、简介并选择分类" }, { status: 400 });
  }
  if (!file || typeof file === "string" || !/\.zip$/i.test(file.name) || !file.size) {
    return NextResponse.json({ error: "请选择 ZIP 文件" }, { status: 400 });
  }
  if (file.size > MAX_ARCHIVE_BYTES) {
    return NextResponse.json({ error: "ZIP 文件不能超过 8 MB" }, { status: 413 });
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const contents = await readSkillArchive(bytes).catch(() => null);
  if (!contents?.readme.trim()) {
    return NextResponse.json({ error: "ZIP 中需要包含可读取的 README.md" }, { status: 400 });
  }

  const collection = await workSkillsCollection();
  const { insertedId } = await collection.insertOne({
    title, description, categoryId, ...contents,
    filename: file.name,
    archive: new Binary(bytes),
    createdAt: new Date(),
  });
  revalidateTag(workSkillsListTag);

  return NextResponse.json({ id: insertedId.toHexString() }, { status: 201 });
}
