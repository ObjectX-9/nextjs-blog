import { getArchiveImageType, readArchiveImage } from "@/lib/work-skill-archive";
import { getSkillCollections, publicWorkSkillArchive, workSkillId, workSkillsCollection } from "@/lib/work-skills";

export const dynamic = "force-dynamic";

const imageCache = new Map<string, ArrayBuffer>();
const pendingImages = new Map<string, Promise<ArrayBuffer | null>>();
const pendingArchives = new Map<string, Promise<Buffer | null>>();
const MAX_CACHED_IMAGES = 32;
const MAX_CACHED_IMAGE_BYTES = 256 * 1024;

function loadArchive(id: ReturnType<typeof workSkillId>, archiveVersion?: string) {
  const key = `${id}/${archiveVersion ?? ""}`;
  const pending = pendingArchives.get(key);
  if (pending) return pending;

  const request = workSkillsCollection().then(async (collection) => {
    const skill = await collection.findOne(
      { ...publicWorkSkillArchive, _id: id, archiveVersion: archiveVersion ?? { $exists: false } },
      { projection: { archive: 1 } },
    );
    const bytes = skill?.archive.value();
    return bytes ? Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength) : null;
  }).finally(() => pendingArchives.delete(key));
  pendingArchives.set(key, request);
  return request;
}

function loadImage(id: ReturnType<typeof workSkillId>, path: string, key: string, archiveVersion?: string) {
  const pending = pendingImages.get(key);
  if (pending) return pending;

  const request = loadArchive(id, archiveVersion).then(async (archive) => {
    if (!archive) return null;

    const bytes = await readArchiveImage(archive, path).catch(() => null);
    if (!bytes) return null;
    const image = new ArrayBuffer(bytes.byteLength);
    new Uint8Array(image).set(bytes);
    return image;
  }).finally(() => pendingImages.delete(key));
  pendingImages.set(key, request);
  return request;
}

export async function GET(_request: Request, { params }: { params: { id: string; path: string[] } }) {
  const requestedVersion = params.path[0]?.match(/^~([a-f0-9]{24})$/)?.[1];
  const path = params.path.slice(requestedVersion ? 1 : 0).join("/");
  const contentType = getArchiveImageType(path);
  if (!contentType) return new Response(null, { status: 404 });

  const id = workSkillId(params.id);
  if (typeof id === "string") await getSkillCollections();
  const skill = await (await workSkillsCollection()).findOne(
    { ...publicWorkSkillArchive, _id: id, ...(requestedVersion ? { archiveVersion: requestedVersion } : {}) },
    { projection: { archiveVersion: 1 } },
  );
  if (!skill) {
    return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  }

  const key = `${id}/${skill.archiveVersion ?? ""}/${path}`;
  const image = imageCache.get(key) ?? await loadImage(id, path, key, skill.archiveVersion);
  if (!image) return new Response(null, { status: 404 });

  if (image.byteLength <= MAX_CACHED_IMAGE_BYTES) {
    imageCache.delete(key);
    imageCache.set(key, image);
    if (imageCache.size > MAX_CACHED_IMAGES) {
      const oldest = imageCache.keys().next().value;
      if (oldest !== undefined) imageCache.delete(oldest);
    }
  }

  return new Response(image, {
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "public, no-cache",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
