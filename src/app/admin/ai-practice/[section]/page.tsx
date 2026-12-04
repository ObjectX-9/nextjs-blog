import { notFound } from "next/navigation";
import PublicContentForm from "@/app/admin/components/PublicContentForm";
import { getContentGroups, getGenerationEntries, getPublicContent, isGenerationSection } from "@/lib/public-content";
import GenerationAdmin from "../GenerationAdmin";
import NotesAdmin, { type NotesSearchParams } from "../NotesAdmin";
import { isNoteCollection } from "@/app/articles/note-collections";
import { aiPracticeSections } from "../sections";

export const dynamic = "force-dynamic";

export default async function AiPracticeSectionPage({ params, searchParams }: { params: { section: string }; searchParams: NotesSearchParams }) {
  const section = aiPracticeSections.find(({ id }) => id === params.section);
  if (!section) notFound();

  if (isGenerationSection(section.id)) {
    const { groups, values, generationCategories } = await getPublicContent(section.id);
    const entries = getGenerationEntries(groups, values).map(({ content, ...entry }) => entry);
    const settings = groups.filter(({ entry }) => !entry).map(({ fields, ...group }) => ({
      ...group,
      fields: fields.map((field) => ({ ...field, value: values[field.key] ?? "" })),
    }));
    return (
      <div className="space-y-5">
        <h1 className="text-2xl font-bold">{section.name}管理</h1>
        <GenerationAdmin key={section.id} section={section.id} initialEntries={entries} initialCategories={generationCategories} settings={settings} />
      </div>
    );
  }

  if (isNoteCollection(section.id)) {
    const groups = section.id === "agent-notes" ? await getContentGroups(section.id) : [];
    return <NotesAdmin collection={section.id} groups={groups} searchParams={searchParams} />;
  }

  const groups = await getContentGroups(section.id);
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">{section.name}管理</h1>
      <PublicContentForm key={section.id} section={section.id} groups={groups} />
    </div>
  );
}
