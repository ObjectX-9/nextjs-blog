import { getSkillCollections } from "@/lib/work-skills";
import WorkSkillsAdmin from "./WorkSkillsAdmin";

export const dynamic = "force-dynamic";

export default async function WorkSkillsAdminPage() {
  return <WorkSkillsAdmin skillCollections={await getSkillCollections()} />;
}
