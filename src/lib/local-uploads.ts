import path from "node:path";
import { open, readFile, stat } from "node:fs/promises";
import { Readable } from "node:stream";

export const uploadRoot = path.resolve(process.env.UPLOAD_DIR || "data/uploads");

export function uploadPath(segments: string[]) {
  if (!segments.length || segments.some(segment => !/^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9]+)?$/.test(segment))) {
    throw new Error("Invalid upload path");
  }
  return path.join(uploadRoot, ...segments);
}

export async function readLocalUpload(url: string) {
  if (!url.startsWith("/uploads/")) throw new Error("Invalid upload URL");
  return readFile(uploadPath(url.slice("/uploads/".length).split("/")));
}

function parseUploadRange(header: string | null, size: number): { start: number; end: number } | false | null {
  const match = header?.match(/^bytes=(\d*)-(\d*)$/i);
  if (!match) return null;

  const [, first, last] = match;
  if (!first && !last) return null;

  const start = first ? Number(first) : Math.max(0, size - Number(last));
  const end = first && last ? Math.min(Number(last), size - 1) : size - 1;
  if (start >= size || end < start) return false;
  return { start, end };
}

export async function streamLocalUpload(filePath: string, {
  rangeHeader = null,
  headersOnly = false,
}: { rangeHeader?: string | null; headersOnly?: boolean } = {}) {
  if (headersOnly) {
    const stats = await stat(filePath);
    if (!stats.isFile()) throw new Error("Invalid upload file");
    return { body: null, size: stats.size, range: null };
  }

  const file = await open(filePath, "r");
  try {
    const stats = await file.stat();
    if (!stats.isFile()) throw new Error("Invalid upload file");
    const { size } = stats;
    const range = parseUploadRange(rangeHeader, size);
    if (size === 0 || range === false) {
      await file.close();
      return { body: null, size, range };
    }

    const body = Readable.toWeb(file.createReadStream(range ?? { end: size - 1 }), {
      strategy: { highWaterMark: 1 },
    }) as ReadableStream<Uint8Array>;
    return { body, size, range };
  } catch (error) {
    await file.close().catch(() => undefined);
    throw error;
  }
}

export function uploadContentType(filename: string) {
  const types: Record<string, string> = {
    jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", gif: "image/gif",
    webp: "image/webp", avif: "image/avif", ico: "image/x-icon", heic: "image/heic",
    mp4: "video/mp4", webm: "video/webm", mov: "video/quicktime",
    md: "text/markdown; charset=utf-8", txt: "text/plain; charset=utf-8",
  };
  return types[filename.split(".").pop()?.toLowerCase() || ""];
}
