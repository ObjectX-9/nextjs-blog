import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { addSkillCategory } from "@/lib/work-skills";
import { verifyAdmin } from "@/utils/auth";

export async function POST(request: Request) {
  if (!(await verifyAdmin())) return NextResponse.json({ error: "需要管理员权限" }, { status: 401 });

  const input = await request.json().catch(() => null);
  const name = typeof input?.name === "string" ? input.name.trim().replace(/\s+/g, " ") : "";
  const href = typeof input?.href === "string" ? input.href : "";
  if (!name || name.length > 40 || !href) {
    return NextResponse.json({ error: "请选择集合并填写不超过 40 个字符的分类名称" }, { status: 400 });
  }

  const result = await addSkillCategory(href, name);
  if (result.status === "not-found") return NextResponse.json({ error: "集合不存在" }, { status: 404 });
  if (result.status === "duplicate") return NextResponse.json({ error: "该集合已有同名分类" }, { status: 409 });

  revalidatePath("/admin/work-skills");
  revalidatePath(href);
  return NextResponse.json(result.category, { status: 201 });
}
