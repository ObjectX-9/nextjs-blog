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

export function readSkillArchive(bytes: Buffer, allowSkillMarkdown = false) {
  return withArchive(bytes, async (path) => {
    const { stdout } = await unzip("unzip", ["-Z1", path], { maxBuffer: 256 * 1024, timeout: 5000 });
    const files = stdout.split(/\r?\n/).filter((entry) => !entry.endsWith("/") && isArchivePath(entry));
    const document = (name: RegExp) => files
      .filter((entry) => name.test(posix.basename(entry)))
      .sort((first, second) => first.split("/").length - second.split("/").length)[0];
    const readmePath = document(/^readme\.md$/i) || (allowSkillMarkdown ? document(/^skill\.md$/i) : undefined);
    if (!readmePath) return null;

    const { stdout: readmeBytes } = await readEntry(path, readmePath, 256 * 1024);
    const images = files.filter((entry) => getArchiveImageType(entry) && !entry.startsWith("__MACOSX/"));
    const coverPath = images.find((entry) => /^cover\./i.test(posix.basename(entry))) ?? images[0];
    return { readme: readmeBytes.toString("utf8"), readmePath, coverPath };
  });
}

export async function readArchiveImage(bytes: Buffer, entry: string) {
  return withArchive(bytes, async (path) => {
    const { stdout } = await readEntry(path, entry, MAX_ARCHIVE_BYTES);
    return stdout;
  });
}
