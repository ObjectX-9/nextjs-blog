import { Binary } from "mongodb";
import { revalidateTag, unstable_cache } from "next/cache";
import { NextResponse } from "next/server";
import { MAX_ARCHIVE_BYTES, readUploadedSkillArchive } from "@/lib/work-skill-archive";
import { MAX_SKILL_COVER_BYTES, readUploadedSkillCover } from "@/lib/work-skill-cover";
import { getSkillCollections, readSkillMetadata, readSkillSale, skillRequiresPurchase, workSkillCoverUrl, workSkillsCollection, workSkillsListTag } from "@/lib/work-skills";
import { verifyAdmin } from "@/utils/auth";
import { getSkillDemoVideoUrls } from "@/lib/skill-product-media";
import { isSkillStorePost } from "@/lib/skill-zpay";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const getWorkSkillsList = unstable_cache(async (includeExamples: boolean) => {
  if (includeExamples) await getSkillCollections();

  const collection = await workSkillsCollection();
  const skills = await collection.find({
    hidden: { $ne: true },
    ...(includeExamples ? {} : { bundled: { $ne: true } }),
  }, {
    projection: { title: 1, description: 1, categoryId: 1, coverPath: 1, archiveVersion: 1, "cover.version": 1, bundled: 1,
      priceFen: 1, purchasePending: 1, publicPreview: 1, bestPractices: 1, demoVideoUrls: 1, demoVideoUrl: 1, publishedForSale: 1 },
  }).sort({ bundled: 1, order: 1, createdAt: -1 }).toArray();

  return skills.map(({ _id, title, description, categoryId, coverPath, archiveVersion, cover, bundled, priceFen, purchasePending, publicPreview, bestPractices, demoVideoUrls, demoVideoUrl, publishedForSale }) => {
    const id = _id.toString();
    const videos = getSkillDemoVideoUrls({ demoVideoUrls, demoVideoUrl });
    return {
      id, title, description, categoryId, priceFen: priceFen ?? 0, purchasePending, publicPreview, bestPractices, demoVideoUrls: videos, demoVideoUrl: videos[0], publishedForSale,
      imageUrl: workSkillCoverUrl(id, { cover, coverPath, archiveVersion, priceFen, purchasePending }),
      customCover: Boolean(cover?.version),
      downloadUrl: bundled && !skillRequiresPurchase({ priceFen, purchasePending }) ? `/api/work-skills/${id}/download` : undefined,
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
  if (length > MAX_ARCHIVE_BYTES + MAX_SKILL_COVER_BYTES + 64 * 1024) {
    return NextResponse.json({ error: "ZIP 和封面合计不能超过 12 MB" }, { status: 413 });
  }

  const form = await request.formData().catch(() => null);
  if ((form?.has("sale") || form?.has("demoVideoUrls") || form?.has("demoVideoUrl") ||
      form?.has("bestPracticeImage") || form?.has("bestPracticeVideo")) && !isSkillStorePost(request)) return NextResponse.json({ error: "无效请求来源" }, { status: 403 });
  const metadata = await readSkillMetadata(form);
  if (!metadata) {
    return NextResponse.json({ error: "请填写名称、简介并选择分类" }, { status: 400 });
  }
  const sale = await readSkillSale(form, metadata.categoryId);
  if (!sale) return NextResponse.json({ error: "请检查垂类 Skill 的分类、售价、产品介绍、最佳实践和示例视频地址" }, { status: 400 });
  const [archive, cover] = await Promise.all([
    readUploadedSkillArchive(form?.get("file")),
    readUploadedSkillCover(form?.get("cover")),
  ]);
  if ("error" in archive) return NextResponse.json({ error: archive.error }, { status: archive.status });
  if ("error" in cover) return NextResponse.json({ error: cover.error }, { status: cover.status });
  const { readme, readmePath, coverPath } = archive.contents;

  const collection = await workSkillsCollection();
  const { insertedId } = await collection.insertOne({
    ...metadata, ...sale, readme, readmePath, coverPath,
    ...(cover.cover ? { cover: cover.cover } : {}),
    filename: archive.file.name,
    archive: new Binary(archive.bytes),
    createdAt: new Date(),
  });
  revalidateTag(workSkillsListTag);

  return NextResponse.json({ id: insertedId.toString() }, { status: 201 });
}
