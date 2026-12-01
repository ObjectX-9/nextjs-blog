import { notFound } from "next/navigation";
import SkillCatalog from "@/components/SkillCatalog";
import { getSkillCollection } from "@/lib/work-skills";

export const dynamic = "force-dynamic";

export default async function VerticalSkillsPage() {
  const collection = await getSkillCollection("/vertical-skills");
  if (!collection) notFound();
  return <SkillCatalog collection={collection} />;
}
