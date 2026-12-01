import SkillDetails from "@/components/SkillDetails";

export const dynamic = "force-dynamic";

export default function WorkSkillsDetailsPage({ params }: { params: { id: string } }) {
  return <SkillDetails id={params.id} href="/work-skills" />;
}
