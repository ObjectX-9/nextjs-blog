import { NextResponse } from "next/server";
import { suggestSkillMetadata } from "@/lib/skill-metadata";
import { MAX_ARCHIVE_BYTES, readUploadedSkillArchive } from "@/lib/work-skill-archive";
import { verifyAdmin } from "@/utils/auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!(await verifyAdmin())) return NextResponse.json({ error: "需要管理员权限" }, { status: 401 });
  if (Number(request.headers.get("content-length")) > MAX_ARCHIVE_BYTES + 64 * 1024) {
    return NextResponse.json({ error: "ZIP 文件不能超过 8 MB" }, { status: 413 });
  }

  const form = await request.formData().catch(() => null);
  const archive = await readUploadedSkillArchive(form?.get("file"), true);
  if ("error" in archive) return NextResponse.json({ error: archive.error }, { status: archive.status });

  const { readme, skillMarkdown } = archive.contents;
  return NextResponse.json(suggestSkillMetadata(readme, skillMarkdown, archive.file.name));
}
