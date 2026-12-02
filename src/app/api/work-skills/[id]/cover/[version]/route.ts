import { workSkillId, workSkillsCollection } from "@/lib/work-skills";

export async function GET(_request: Request, { params }: { params: { id: string; version: string } }) {
  if (!/^[a-f0-9]{24}$/.test(params.version)) return new Response(null, { status: 404 });
  const skill = await (await workSkillsCollection()).findOne({
    _id: workSkillId(params.id),
    "cover.version": params.version,
    hidden: { $ne: true },
  }, { projection: { "cover.bytes": 1 } });
  const bytes = skill?.cover?.bytes.value();
  if (!bytes) return new Response(null, { status: 404 });

  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "public, max-age=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
