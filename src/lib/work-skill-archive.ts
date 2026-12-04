import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, posix } from "node:path";
import { promisify } from "node:util";

const unzip = promisify(execFile);
const imageTypes: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".avif": "image/avif",
};

export const MAX_ARCHIVE_BYTES = 8 * 1024 * 1024;

export function skillArchiveDownload(filename: string, bytes: Uint8Array) {
  const name = encodeURIComponent(filename).replace(/[!'()*]/g, (character) =>
    `%${character.charCodeAt(0).toString(16).toUpperCase()}`
  );
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="skill.zip"; filename*=UTF-8''${name}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}

function isArchivePath(path: string) {
  return path.split("/").every((part) => part !== "." && part !== ".." &&
    /^[\p{L}\p{M}\p{N}_. ()-]+$/u.test(part)) && !path.startsWith("-");
}

export function getArchiveImageType(path: string) {
  return isArchivePath(path) ? imageTypes[posix.extname(path).toLowerCase()] : undefined;
}

async function withArchive<T>(bytes: Buffer, processArchive: (path: string) => Promise<T>) {
  const directory = await mkdtemp(join(tmpdir(), "work-skill-"));
  const path = join(directory, "skill.zip");
  try {
    await writeFile(path, bytes);
    return await processArchive(path);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

function readEntry(path: string, entry: string, maxBuffer: number) {
  return unzip("unzip", ["-p", path, entry], { encoding: "buffer", maxBuffer, timeout: 5000 });
}

export function readSkillArchive(bytes: Buffer, allowSkillMarkdown = false, includeSkillMarkdown = false) {
  return withArchive(bytes, async (path) => {
    const { stdout } = await unzip("unzip", ["-Z1", path], { maxBuffer: 256 * 1024, timeout: 5000 });
    const files = stdout.split(/\r?\n/).filter((entry) =>
      !entry.endsWith("/") && !entry.startsWith("__MACOSX/") && isArchivePath(entry));
    const document = (name: RegExp) => files
      .filter((entry) => name.test(posix.basename(entry)))
      .sort((first, second) => first.split("/").length - second.split("/").length)[0];
    const skillPath = allowSkillMarkdown ? document(/^skill\.md$/i) : undefined;
    const loadMarkdown = (entry: string) => readEntry(path, entry, 256 * 1024)
      .then(({ stdout }) => stdout.toString("utf8"))
      .catch(() => "");
    let readmePath = document(/^readme\.md$/i) || skillPath;
    if (!readmePath) return null;
    let readme = await loadMarkdown(readmePath);
    if (!readme.trim() && skillPath && skillPath !== readmePath) {
      readmePath = skillPath;
      readme = await loadMarkdown(skillPath);
    }
    if (!readme.trim()) return null;
    const skillMarkdown = includeSkillMarkdown && skillPath
      ? skillPath === readmePath ? readme : await loadMarkdown(skillPath) || undefined
      : undefined;
    const images = files.filter((entry) => getArchiveImageType(entry));
    const coverPath = images.find((entry) => /^cover\./i.test(posix.basename(entry))) ?? images[0];
    return { readme, readmePath, coverPath, skillMarkdown };
  });
}

export async function readUploadedSkillArchive(file: FormDataEntryValue | null | undefined, includeSkillMarkdown = false) {
  if (!file || typeof file === "string" || !/\.zip$/i.test(file.name) || !file.size) {
    return { error: "请选择 ZIP 文件", status: 400 } as const;
  }
  if (file.size > MAX_ARCHIVE_BYTES) {
    return { error: "ZIP 文件不能超过 8 MB", status: 413 } as const;
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  const contents = await readSkillArchive(bytes, true, includeSkillMarkdown).catch(() => null);
  if (!contents?.readme.trim()) {
    return { error: "ZIP 中需要包含可读取的 SKILL.md 或 README.md", status: 400 } as const;
  }
  return { file, bytes, contents } as const;
}

export async function readArchiveImage(bytes: Buffer, entry: string) {
  return withArchive(bytes, async (path) => {
    const { stdout } = await readEntry(path, entry, MAX_ARCHIVE_BYTES);
    return stdout;
  });
}
