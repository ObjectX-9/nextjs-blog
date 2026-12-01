import { redirect } from "next/navigation";
import { aiPracticeSections } from "./sections";

export default function AiPracticeAdminPage({ searchParams }: { searchParams: { section?: string } }) {
  const section = aiPracticeSections.find(({ id }) => id === searchParams.section) ?? aiPracticeSections[0];
  redirect(`/admin/ai-practice/${section.id}`);
}
