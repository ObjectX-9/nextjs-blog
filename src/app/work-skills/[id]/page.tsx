import SkillDetails from "@/components/SkillDetails";
import { allWorkSkills, workSkillsConfig } from "@/config/work-skills";

export function generateStaticParams() {
  return allWorkSkills.map(({ id }) => ({ id }));
}

export default function WorkSkillDetailsPage({ params }: { params: { id: string } }) {
  return <SkillDetails id={params.id} collection={workSkillsConfig} />;
}
