import SkillCatalog from "@/components/SkillCatalog";
import { workSkillsConfig } from "@/config/work-skills";

export default function WorkSkillsPage() {
  return <SkillCatalog collection={workSkillsConfig} />;
}
