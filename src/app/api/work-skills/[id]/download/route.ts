import { getSkillCollections, publicWorkSkillArchive, skillRequiresPurchase, workSkillId, workSkillsCollection } from "@/lib/work-skills";
import { buyerOwnsSkill, currentSkillBuyerContext } from "@/lib/skill-orders";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const id = workSkillId(params.id);
  if (typeof id === "string") await getSkillCollections();
  const collection = await workSkillsCollection();
  const metadata = await collection.findOne({ _id: id }, { projection: { priceFen: 1, purchasePending: 1, hidden: 1 } });
  if (!metadata) return new Response(null, { status: 404 });
  const privateDownload = metadata.hidden || skillRequiresPurchase(metadata);
  if (privateDownload && !(await buyerOwnsSkill(id.toString(), await currentSkillBuyerContext()))) {
    return new Response(metadata.hidden ? null : metadata.purchasePending ? "此 Skill 暂未开放下载" : "请先购买此 Skill", {
      status: metadata.hidden ? 404 : 402, headers: { "Cache-Control": "private, no-store" },
    });
  }
  const skill = await collection.findOne({
    _id: id,
    ...(privateDownload ? {} : publicWorkSkillArchive),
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
    },
  });
}
