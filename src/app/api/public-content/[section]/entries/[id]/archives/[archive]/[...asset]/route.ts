import { getGenerationArchiveBytes } from "@/lib/generation-skill-archives";
import { hasGenerationArchive, isGenerationSection } from "@/lib/public-content";
import { getArchiveImageType, readArchiveImage } from "@/lib/work-skill-archive";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: {
  params: { section: string; id: string; archive: string; asset: string[] };
}) {
  const { section, id, archive, asset } = params;
  if (!isGenerationSection(section) || !/^[a-f0-9]{24}$/.test(archive)) return new Response(null, { status: 404 });

  const isDownload = asset.length === 1 && asset[0] === "download";
  const path = asset.slice(1).join("/");
  const imageType = asset[0] === "images" ? getArchiveImageType(path) : undefined;
  if ((!isDownload && !imageType) || !(await hasGenerationArchive(section, id, archive))) {
    return new Response(null, { status: 404 });
  }
  const record = await getGenerationArchiveBytes(section, id, archive);
  if (!record) return new Response(null, { status: 404 });

  const bytes = record.bytes.value();
  if (isDownload) {
    const filename = encodeURIComponent(Buffer.from(record.filename).toString("utf8")).replace(/[!'()*]/g, (character) =>
      `%${character.charCodeAt(0).toString(16).toUpperCase()}`
    );
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="skill.zip"; filename*=UTF-8''${filename}`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  const image = await readArchiveImage(Buffer.from(bytes), path).catch(() => null);
  if (!image || !imageType) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(image), {
    headers: {
      "Content-Type": imageType,
      "Cache-Control": "public, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
