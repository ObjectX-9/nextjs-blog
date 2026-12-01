import { Binary } from "mongodb";
import { revalidateTag, unstable_cache } from "next/cache";
import { NextResponse } from "next/server";
import { MAX_ARCHIVE_BYTES, readSkillArchive } from "@/lib/work-skill-archive";
import { getSkillCollections, readSkillMetadata, workSkillAssetUrl, workSkillsCollection, workSkillsListTag } from "@/lib/work-skills";
import { verifyAdmin } from "@/utils/auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const getWorkSkillsList = unstable_cache(async (includeExamples: boolean) => {
  if (includeExamples) await getSkillCollections();

  const collection = await workSkillsCollection();
  const skills = await collection.find({
    hidden: { $ne: true },
    ...(includeExamples ? {} : { bundled: { $ne: true } }),
  }, {
    projection: { title: 1, description: 1, categoryId: 1, coverPath: 1, bundled: 1 },
  }).sort({ bundled: 1, order: 1, createdAt: -1 }).toArray();

  return skills.map(({ _id, title, description, categoryId, coverPath, bundled }) => {
    const id = _id.toString();
    return {
      id, title, description, categoryId,
      imageUrl: coverPath ? workSkillAssetUrl(id, coverPath) : undefined,
      downloadUrl: bundled ? `/api/work-skills/${id}/download` : undefined,
      bundled,
    };
  });
}, [workSkillsListTag], { tags: [workSkillsListTag], revalidate: 30 });

export async function GET(request: Request) {
  const includeExamples = new URL(request.url).searchParams.get("includeExamples") === "true";
  return NextResponse.json(await getWorkSkillsList(includeExamples));
}

export async function POST(request: Request) {
  if (!(await verifyAdmin())) return NextResponse.json({ error: "需要管理员权限" }, { status: 401 });

  const length = Number(request.headers.get("content-length"));
  if (length > MAX_ARCHIVE_BYTES + 64 * 1024) {
    return NextResponse.json({ error: "ZIP 文件不能超过 8 MB" }, { status: 413 });
  }

  const form = await request.formData().catch(() => null);
  const metadata = await readSkillMetadata(form);
  const file = form?.get("file");
  if (!metadata) {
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
    ...metadata, ...contents,
    filename: file.name,
    archive: new Binary(bytes),
    createdAt: new Date(),
  });
  revalidateTag(workSkillsListTag);

  return NextResponse.json({ id: insertedId.toString() }, { status: 201 });
}
