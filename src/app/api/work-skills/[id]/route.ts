import { Binary, ObjectId } from "mongodb";
import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { getSkillCollections, readSkillMetadata, workSkillId, workSkillsCollection, workSkillsListTag } from "@/lib/work-skills";
import { verifyAdmin } from "@/utils/auth";
import { MAX_SKILL_COVER_BYTES, readUploadedSkillCover } from "@/lib/work-skill-cover";
import { MAX_ARCHIVE_BYTES, readUploadedSkillArchive } from "@/lib/work-skill-archive";

type SkillContext = { params: { id: string } };

export async function PUT(request: Request, { params: { id } }: SkillContext) {
  if (!(await verifyAdmin())) return NextResponse.json({ error: "需要管理员权限" }, { status: 401 });

  if (Number(request.headers.get("content-length")) > MAX_ARCHIVE_BYTES + MAX_SKILL_COVER_BYTES + 64 * 1024) {
    return NextResponse.json({ error: "ZIP 和封面合计不能超过 12 MB" }, { status: 413 });
  }
  const form = await request.formData().catch(() => null);
  const metadata = await readSkillMetadata(form);
  if (!metadata) return NextResponse.json({ error: "请填写名称、简介并选择分类" }, { status: 400 });

  const collection = await workSkillsCollection();
  const filter = { _id: workSkillId(id), hidden: { $ne: true } };
  const existing = await collection.findOne(filter, { projection: { categoryId: 1, bundled: 1, archiveVersion: 1 } });
  if (!existing) return NextResponse.json({ error: "Skill 不存在" }, { status: 404 });

  if (existing.bundled) {
    const catalogs = await getSkillCollections();
    const owner = catalogs.find(({ categories }) => categories.some(({ id }) => id === existing.categoryId));
    if (!owner?.categories.some(({ id }) => id === metadata.categoryId)) {
      return NextResponse.json({ error: "内置 Skill 只能在原集合内调整分类" }, { status: 400 });
    }
  }

  const file = form?.get("file");
  const [archive, cover] = await Promise.all([
    file == null ? undefined : readUploadedSkillArchive(file),
    readUploadedSkillCover(form?.get("cover")),
  ]);
  if (archive && "error" in archive) return NextResponse.json({ error: archive.error }, { status: archive.status });
  if ("error" in cover) return NextResponse.json({ error: cover.error }, { status: cover.status });

  const replacement = archive && {
    filename: archive.file.name,
    archive: new Binary(archive.bytes),
    archiveVersion: new ObjectId().toHexString(),
    readme: archive.contents.readme,
    readmePath: archive.contents.readmePath,
    ...(archive.contents.coverPath ? { coverPath: archive.contents.coverPath } : {}),
  };
  const result = await collection.updateOne(
    replacement ? { ...filter, archiveVersion: existing.archiveVersion ?? { $exists: false } } : filter,
    {
      $set: { ...metadata, ...replacement, ...(cover.cover ? { cover: cover.cover } : {}) },
      ...(replacement && !replacement.coverPath ? { $unset: { coverPath: "" as const } } : {}),
    },
  );
  if (!result.matchedCount) {
    return replacement
      ? NextResponse.json({ error: "Skill 的 ZIP 已变更，请刷新后重试" }, { status: 409 })
      : NextResponse.json({ error: "Skill 不存在" }, { status: 404 });
  }
  revalidateTag(workSkillsListTag);
  return NextResponse.json({ id });
}

export async function DELETE(_request: Request, { params: { id } }: SkillContext) {
  if (!(await verifyAdmin())) return NextResponse.json({ error: "需要管理员权限" }, { status: 401 });

  const collection = await workSkillsCollection();
  if (ObjectId.isValid(id)) {
    await collection.deleteOne({ _id: new ObjectId(id) });
  } else {
    await getSkillCollections();
    const result = await collection.updateOne({ _id: id, bundled: true }, { $set: { hidden: true } });
    if (!result.matchedCount) return NextResponse.json({ error: "Skill 不存在" }, { status: 404 });
  }
  revalidateTag(workSkillsListTag);
  return NextResponse.json({ id });
}
