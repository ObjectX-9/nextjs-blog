import { createHash } from "node:crypto";
import { getDb } from "@/lib/mongodb";
import { getSkillCollections, publicWorkSkillArchive, skillRequiresPurchase, workSkillId, workSkillsCollection } from "@/lib/work-skills";
import { buyerOwnsSkill, currentSkillBuyerContext } from "@/lib/skill-orders";

export const dynamic = "force-dynamic";

type SkillTestDownload = { _id: string; skillId: string; archiveVersion: string; expiresAt: Date };

export async function GET(request: Request, { params }: { params: { id: string } }) {
  const id = workSkillId(params.id);
  if (typeof id === "string") await getSkillCollections();
  const collection = await workSkillsCollection();
  const metadata = await collection.findOne({ _id: id }, { projection: { priceFen: 1, purchasePending: 1, hidden: 1, archiveVersion: 1 } });
  if (!metadata) return new Response(null, { status: 404 });
  const privateDownload = metadata.hidden || skillRequiresPurchase(metadata);
  const testToken = new URL(request.url).searchParams.get("testDownload");
  const authorizedTest = privateDownload && !metadata.hidden && metadata.archiveVersion && testToken && /^[a-f0-9]{64}$/.test(testToken) &&
    await (await getDb()).collection<SkillTestDownload>("skillTestDownloads").findOne({
      _id: createHash("sha256").update(testToken).digest("hex"),
      skillId: id.toString(),
      archiveVersion: metadata.archiveVersion,
      expiresAt: { $gt: new Date() },
    }, { projection: { _id: 1 } });
  if (privateDownload && !authorizedTest && !(await buyerOwnsSkill(id.toString(), await currentSkillBuyerContext()))) {
    return new Response(metadata.hidden ? null : metadata.purchasePending ? "此 Skill 暂未开放下载" : "请先购买此 Skill", {
      status: metadata.hidden ? 404 : 402, headers: { "Cache-Control": "private, no-store" },
    });
  }
  const skill = await collection.findOne({
    _id: id,
    ...(privateDownload ? {} : publicWorkSkillArchive),
    ...(authorizedTest ? { hidden: { $ne: true }, archiveVersion: metadata.archiveVersion } : {}),
  }, { projection: { filename: 1, archive: 1 } });
  if (!skill) return new Response(null, { status: 404 });

  const filename = encodeURIComponent(Buffer.from(skill.filename).toString("utf8")).replace(/[!'()*]/g, (character) =>
    `%${character.charCodeAt(0).toString(16).toUpperCase()}`
  );
  return new Response(new Uint8Array(skill.archive.value()), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="skill.zip"; filename*=UTF-8''${filename}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
