import { getSkillCollections, workSkillId, workSkillsCollection } from "@/lib/work-skills";

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const id = workSkillId(params.id);
  if (typeof id === "string") await getSkillCollections();
  const collection = await workSkillsCollection();
  const skill = await collection.findOne({ _id: id, hidden: { $ne: true } }, { projection: { filename: 1, archive: 1 } });
  if (!skill) return new Response(null, { status: 404 });

  const filename = encodeURIComponent(Buffer.from(skill.filename).toString("utf8")).replace(/[!'()*]/g, (character) =>
    `%${character.charCodeAt(0).toString(16).toUpperCase()}`
  );
  return new Response(new Uint8Array(skill.archive.value()), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="skill.zip"; filename*=UTF-8''${filename}`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
