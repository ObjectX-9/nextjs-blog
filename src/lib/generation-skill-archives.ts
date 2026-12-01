import { Binary, ObjectId } from "mongodb";
import type { GenerationArchive, GenerationSection } from "@/app/ai-practice/generation";
import { getDb } from "@/lib/mongodb";
import { readSkillArchive } from "@/lib/work-skill-archive";

type ArchiveRecord = {
  section: GenerationSection;
  entryId: string;
  filename: string;
  readme: string;
  bytes: Binary;
};

async function archives() {
  return (await getDb()).collection<ArchiveRecord>("generationSkillArchives");
}

export async function storeGenerationArchive(section: GenerationSection, entryId: string, file: File): Promise<GenerationArchive | null> {
  const bytes = Buffer.from(await file.arrayBuffer());
  const parsed = await readSkillArchive(bytes, true).catch(() => null);
  if (!parsed?.readme.trim()) return null;
  const { insertedId } = await (await archives()).insertOne({
    section, entryId, filename: file.name, readme: parsed.readme, bytes: new Binary(bytes),
  });
  return { id: insertedId.toHexString(), filename: file.name, readmePath: parsed.readmePath, coverPath: parsed.coverPath };
}

export async function getGenerationArchiveReadme(section: GenerationSection, entryId: string, archiveId: string) {
  const document = await (await archives()).findOne(
    { _id: new ObjectId(archiveId), section, entryId },
    { projection: { readme: 1 } },
  );
  return document?.readme;
}

export async function getGenerationArchiveBytes(section: GenerationSection, entryId: string, archiveId: string) {
  return (await archives()).findOne(
    { _id: new ObjectId(archiveId), section, entryId },
    { projection: { filename: 1, bytes: 1 } },
  );
}

export async function removeGenerationArchive(section: GenerationSection, entryId: string, archiveId: string) {
  await (await archives()).deleteOne({ _id: new ObjectId(archiveId), section, entryId });
}
