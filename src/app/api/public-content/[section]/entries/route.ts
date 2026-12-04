import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { materialsAdminPath, resolveMaterialCategory, uncategorizedGeneration, type GenerationEntryInput, type GenerationSection } from "@/app/ai-practice/generation";
import { isContentUrl } from "@/lib/content-url";
import { removeGenerationArchive, storeGenerationArchive } from "@/lib/generation-skill-archives";
import { deleteGenerationEntry, getGenerationEntries, getMaterialsContent, getPublicContent, isGenerationSection, saveGenerationEntry } from "@/lib/public-content";
import { MAX_ARCHIVE_BYTES } from "@/lib/work-skill-archive";
import { verifyAdmin } from "@/utils/auth";

function getId(request: Request) {
  const id = new URL(request.url).searchParams.get("id");
  return id && /^[a-z0-9-]{1,100}$/.test(id) ? id : null;
}

function readEntry(body: unknown, previous?: GenerationEntryInput): GenerationEntryInput | null {
  if (!body || typeof body !== "object") return null;
  const { kind, categoryId, subcategoryId, title, summary, image, download, href, content } = body as Record<string, unknown>;
  if ((kind !== "prompt" && kind !== "skill") ||
      typeof title !== "string" || typeof summary !== "string" ||
      typeof image !== "string" || typeof download !== "string" ||
      typeof href !== "string" || typeof content !== "string" ||
      (categoryId !== undefined && typeof categoryId !== "string") ||
      (subcategoryId !== undefined && typeof subcategoryId !== "string")) return null;

  const input: GenerationEntryInput = {
    kind, categoryId: categoryId === undefined ? previous?.categoryId : categoryId || undefined,
    subcategoryId: subcategoryId === undefined ? previous?.subcategoryId : subcategoryId || undefined,
    title: title.trim(), summary: summary.trim(), image: image.trim(),
    download: download.trim(), href: href.trim(), content,
  };
  if (!input.title || input.title.length > 80 || !input.summary || input.summary.length > 2_000 ||
      content.length > 100_000 ||
      [input.image, input.download, input.href].some((url) => url && (url.length > 2_000 || !isContentUrl(url)))) return null;
  return input;
}

function refreshGenerationPages(section: GenerationSection, id: string) {
  if (section === "materials") {
    revalidatePath("/ai-materials", "layout");
    revalidatePath(materialsAdminPath(), "layout");
    return;
  }
  revalidatePath(`/ai-practice/${section}`);
  revalidatePath(`/ai-practice/${section}/${id}`);
}

async function cleanUpArchive(section: GenerationSection, entryId: string, archiveId: string) {
  await removeGenerationArchive(section, entryId, archiveId).catch((error) => console.error(error));
}

async function handleRequest(request: Request, { params: { section } }: { params: { section: string } }) {
  if (!(await verifyAdmin())) return NextResponse.json({ error: "需要管理员权限" }, { status: 401 });
  if (!isGenerationSection(section)) return NextResponse.json({ error: "栏目不存在" }, { status: 404 });

  const creating = request.method === "POST";
  const category = section === "materials" ? new URL(request.url).searchParams.get("category") : null;
  const id = creating ? randomUUID() : getId(request);
  if (!id) return NextResponse.json({ error: "条目不存在" }, { status: 404 });

  try {
    const { groups, values, generationCategories, materialSubcategories } = section === "materials"
      ? await getMaterialsContent() : await getPublicContent(section);
    if (category && category !== uncategorizedGeneration.id && !generationCategories.some(({ id }) => id === category)) {
      return NextResponse.json({ error: "分类不存在" }, { status: 404 });
    }
    const previous = creating ? undefined : getGenerationEntries(groups, values).find((item) => item.id === id);
    if (!creating && (!previous || (category && resolveMaterialCategory(previous.categoryId, generationCategories).id !== category))) {
      return NextResponse.json({ error: "条目不存在" }, { status: 404 });
    }
    if (request.method === "GET") return NextResponse.json(previous);
    const previousArchiveId = previous?.archive?.id;
    const previousCategory = category && previous ? { categoryId: previous.categoryId } : undefined;

    if (request.method === "DELETE") {
      if (!(await deleteGenerationEntry(section, id, previousArchiveId, previousCategory))) {
        return NextResponse.json({ error: "条目已变更，请刷新后重试" }, { status: 409 });
      }
      if (previousArchiveId) await cleanUpArchive(section, id, previousArchiveId);
      refreshGenerationPages(section, id);
      return NextResponse.json({ id });
    }

    const multipart = request.headers.get("content-type")?.startsWith("multipart/form-data");
    if (multipart && Number(request.headers.get("content-length")) > MAX_ARCHIVE_BYTES + 512 * 1024) {
      return NextResponse.json({ error: "ZIP 文件不能超过 8 MB" }, { status: 413 });
    }
    const form = multipart ? await request.formData().catch(() => null) : null;
    const body = multipart
      ? form && Object.fromEntries(form)
      : await request.json().catch(() => null);
    const entry = readEntry(body, previous);
    if (!entry) return NextResponse.json({ error: "请填写标题和摘要，并检查地址格式及内容长度" }, { status: 400 });
    if (category) entry.categoryId = category === uncategorizedGeneration.id ? undefined : category;
    if (entry.categoryId && !generationCategories.some(({ id }) => id === entry.categoryId)) {
      return NextResponse.json({ error: "请选择当前栏目的有效分类" }, { status: 400 });
    }
    const parentId = resolveMaterialCategory(entry.categoryId, generationCategories).id;
    if (section !== "materials") {
      delete entry.subcategoryId;
    } else if (entry.subcategoryId && !materialSubcategories?.some(({ id, parentId: parent }) => id === entry.subcategoryId && parent === parentId)) {
      if (body?.subcategoryId !== undefined) {
        return NextResponse.json({ error: "请选择当前物料栏目的分类" }, { status: 400 });
      }
      delete entry.subcategoryId;
    }

    const file = form?.get("zip");
    if (section === "materials" && (entry.kind !== "prompt" || !entry.content.trim() || file)) {
      return NextResponse.json({ error: "请填写可复制的 Prompt" }, { status: 400 });
    }
    if (typeof file === "string" || (file && (entry.kind !== "skill" || !file.size || !/\.zip$/i.test(file.name)))) {
      return NextResponse.json({ error: "请选择 Skill 类型并上传 ZIP 文件" }, { status: 400 });
    }
    if (file && file.size > MAX_ARCHIVE_BYTES) {
      return NextResponse.json({ error: "ZIP 文件不能超过 8 MB" }, { status: 413 });
    }

    const existingArchive = entry.kind === "skill" ? previous?.archive : undefined;
    if (!entry.href && !entry.content.trim() && !file && !existingArchive) {
      return NextResponse.json({ error: "请填写正文、外部链接，或上传 Skill ZIP" }, { status: 400 });
    }
    const uploaded = file ? await storeGenerationArchive(section, id, file) : undefined;
    if (file && !uploaded) {
      return NextResponse.json({ error: "ZIP 须包含可读取的 README.md 或 SKILL.md" }, { status: 400 });
    }
    const archive = uploaded ?? existingArchive;
    if (!(await saveGenerationEntry(section, id, entry, { create: creating, previousArchiveId, previousCategory, archive }))) {
      if (uploaded) await cleanUpArchive(section, id, uploaded.id);
      return NextResponse.json({ error: "条目已变更，请刷新后重试" }, { status: 409 });
    }
    if (previousArchiveId && previousArchiveId !== archive?.id) await cleanUpArchive(section, id, previousArchiveId);
    refreshGenerationPages(section, id);
    return NextResponse.json({ id, ...entry, archive }, { status: creating ? 201 : 200 });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "操作失败，请重试" }, { status: 500 });
  }
}

export { handleRequest as GET, handleRequest as POST, handleRequest as PUT, handleRequest as DELETE };
