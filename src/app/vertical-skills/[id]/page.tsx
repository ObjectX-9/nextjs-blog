import SkillDetails from "@/components/SkillDetails";
import { verticalSkillsConfig } from "@/config/work-skills";

export default function VerticalSkillDetailsPage({ params }: { params: { id: string } }) {
  return <SkillDetails id={params.id} collection={verticalSkillsConfig} />;
}
