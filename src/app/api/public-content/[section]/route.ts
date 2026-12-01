import { NextResponse } from "next/server";
import { getPublicContent, isContentSection, isGenerationSection, saveContentValues } from "@/lib/public-content";
import { isContentUrl } from "@/lib/content-url";
import { verifyAdmin } from "@/utils/auth";

export async function PUT(request: Request, { params }: { params: { section: string } }) {
  if (!(await verifyAdmin())) return NextResponse.json({ error: "需要管理员权限" }, { status: 401 });
  const { section } = params;
  if (!isContentSection(section)) return NextResponse.json({ error: "内容不存在" }, { status: 404 });

  const body = await request.json().catch(() => null);
  if (typeof body !== "object" || !body || Array.isArray(body)) {
    return NextResponse.json({ error: "内容格式有误" }, { status: 400 });
  }

  const { groups } = await getPublicContent(section);
  const editableGroups = isGenerationSection(section) ? groups.filter(({ entry }) => !entry) : groups;
  const fields = new Map(editableGroups.flatMap(({ fields }) => fields.map((field) => [field.key, field] as const)));
  const values: Record<string, string> = {};
  for (const [key, raw] of Object.entries(body)) {
    const field = fields.get(key);
    if (!field || typeof raw !== "string") {
      return NextResponse.json({ error: "内容格式有误" }, { status: 400 });
    }
    const { label, type, optional } = field;
    const value = type === "markdown" ? raw : raw.trim();
    const limit = type === "markdown" ? 100_000 : 2_000;
    if ((!optional && !value.trim()) || value.length > limit || (type === "url" && value && !isContentUrl(value))) {
      return NextResponse.json({ error: `${label}格式有误或超出长度限制` }, { status: 400 });
    }
    values[key] = value;
  }
  if (!Object.keys(values).length) return NextResponse.json({ values });

  try {
    await saveContentValues(section, values);
    return NextResponse.json({ values });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "保存失败，请重试" }, { status: 500 });
  }
}
