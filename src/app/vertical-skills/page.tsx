import SkillCatalog from "@/components/SkillCatalog";
import { verticalSkillsConfig } from "@/config/work-skills";

export default function VerticalSkillsPage() {
  return <SkillCatalog collection={verticalSkillsConfig} />;
}
