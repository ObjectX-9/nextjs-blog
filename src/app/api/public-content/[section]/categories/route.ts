import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { materialsAdminPath, uncategorizedGeneration } from "@/app/ai-practice/generation";
import { addGenerationCategory, deleteMaterialSubcategory, getMaterialsContent, isGenerationSection, saveMaterialSubcategory } from "@/lib/public-content";
import { verifyAdmin } from "@/utils/auth";

async function mutateCategory(request: Request, { params: { section } }: { params: { section: string } }) {
  if (!(await verifyAdmin())) return NextResponse.json({ error: "需要管理员权限" }, { status: 401 });
  if (!isGenerationSection(section)) return NextResponse.json({ error: "栏目不存在" }, { status: 404 });

  const { searchParams } = new URL(request.url);
  const parentId = section === "materials" ? searchParams.get("category") : null;
  const id = searchParams.get("id");
  if (request.method !== "POST" && (!parentId || !id)) {
    return NextResponse.json({ error: "请选择要管理的分类" }, { status: 400 });
  }

  const body = request.method === "DELETE" ? null : await request.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name.trim().replace(/\s+/g, " ") : "";
  if (request.method !== "DELETE" && (!name || name.length > 40 || name === uncategorizedGeneration.name)) {
    return NextResponse.json({ error: "请输入有效的分类名称，最多 40 个字符" }, { status: 400 });
  }
  if (parentId) {
    const { generationCategories, materialSubcategories } = await getMaterialsContent();
    if (parentId !== uncategorizedGeneration.id && !generationCategories.some((item) => item.id === parentId)) {
      return NextResponse.json({ error: "物料栏目不存在" }, { status: 404 });
    }
    if (request.method !== "POST" && !materialSubcategories.some((item) => item.id === id && item.parentId === parentId)) {
      return NextResponse.json({ error: "当前栏目没有这个分类" }, { status: 404 });
    }
  }
  const category = parentId
    ? request.method === "DELETE" && id
      ? await deleteMaterialSubcategory(parentId, id)
      : await saveMaterialSubcategory(parentId, name, request.method === "PATCH" ? id ?? undefined : undefined)
    : await addGenerationCategory(section, name);
  if (!category && request.method === "DELETE") {
    return NextResponse.json({ error: "分类仍有物料，移动物料后才能删除" }, { status: 409 });
  }
  if (!category) return NextResponse.json({ error: "当前栏目已有同名分类" }, { status: 409 });

  if (section === "materials") {
    revalidatePath("/ai-materials", "layout");
    revalidatePath(materialsAdminPath(), "layout");
  } else {
    revalidatePath(`/ai-practice/${section}`);
    revalidatePath(`/admin/ai-practice/${section}`);
  }
  return NextResponse.json(category, { status: request.method === "POST" ? 201 : 200 });
}

export { mutateCategory as POST, mutateCategory as PATCH, mutateCategory as DELETE };
