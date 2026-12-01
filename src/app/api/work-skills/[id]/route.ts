import { ObjectId } from "mongodb";
import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { getSkillCollections, readSkillMetadata, workSkillId, workSkillsCollection, workSkillsListTag } from "@/lib/work-skills";
import { verifyAdmin } from "@/utils/auth";

type SkillContext = { params: { id: string } };

export async function PUT(request: Request, { params: { id } }: SkillContext) {
  if (!(await verifyAdmin())) return NextResponse.json({ error: "需要管理员权限" }, { status: 401 });

  const metadata = await readSkillMetadata(await request.formData().catch(() => null));
  if (!metadata) return NextResponse.json({ error: "请填写名称、简介并选择分类" }, { status: 400 });

  const collection = await workSkillsCollection();
  const filter = { _id: workSkillId(id), hidden: { $ne: true } };
  const existing = await collection.findOne(filter, { projection: { categoryId: 1, bundled: 1 } });
  if (!existing) return NextResponse.json({ error: "Skill 不存在" }, { status: 404 });

  if (existing.bundled) {
    const catalogs = await getSkillCollections();
    const owner = catalogs.find(({ categories }) => categories.some(({ id }) => id === existing.categoryId));
    if (!owner?.categories.some(({ id }) => id === metadata.categoryId)) {
      return NextResponse.json({ error: "内置 Skill 只能在原集合内调整分类" }, { status: 400 });
    }
  }

  const result = await collection.updateOne(filter, { $set: metadata });
  if (!result.matchedCount) return NextResponse.json({ error: "Skill 不存在" }, { status: 404 });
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
