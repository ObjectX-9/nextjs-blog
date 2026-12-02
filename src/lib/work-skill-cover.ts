import { Binary, ObjectId } from "mongodb";
import sharp from "sharp";

export const MAX_SKILL_COVER_BYTES = 4 * 1024 * 1024;
const coverFormats = new Set(["jpeg", "png", "webp", "gif", "heif"]);

export async function readUploadedSkillCover(file: FormDataEntryValue | null | undefined) {
  if (file == null) return { cover: undefined } as const;
  if (typeof file === "string" || !file.size) {
    return { error: "请选择有效的封面图片", status: 400 } as const;
  }
  if (file.size > MAX_SKILL_COVER_BYTES) {
    return { error: "封面图片不能超过 4 MB", status: 413 } as const;
  }

  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 24_000_000 });
    const { format } = await image.metadata();
    if (!format || !coverFormats.has(format)) throw new Error("Unsupported format");
    const bytes = await image.rotate().resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 86 }).toBuffer();
    return { cover: { version: new ObjectId().toHexString(), bytes: new Binary(bytes) } } as const;
  } catch {
    return { error: "无法读取封面图片，请选择 PNG、JPEG、WebP、GIF 或 AVIF 图片", status: 400 } as const;
  }
}
