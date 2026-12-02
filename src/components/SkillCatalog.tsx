"use client";

import { useEffect, useMemo, useState } from "react";
import ResourceCatalog, { type CatalogCategory } from "@/components/ResourceCatalog";
import type { SkillCollection } from "@/lib/work-skills";
import { getCatalogSkills, type CatalogSkill } from "@/app/business/work-skills";
import { skillAgentCommand } from "@/lib/skill-agent-command";

const coverBackgrounds = ["#e8eff8", "#eee9f8", "#e5f1ec", "#f8ede5"];

export default function SkillCatalog({ collection }: { collection: SkillCollection }) {
  const [skills, setSkills] = useState<CatalogSkill[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    void getCatalogSkills(controller.signal)
      .then((skills) => {
        if (!controller.signal.aborted) setSkills(skills);
      })
      .catch((error) => {
        if (!controller.signal.aborted) console.error(error);
      });
    return () => controller.abort();
  }, []);

  const categories = useMemo(() => {
    const categoryBackgrounds = new Map(collection.categories.map(({ id }, index) =>
      [id, coverBackgrounds[index % coverBackgrounds.length]] as const,
    ));
    const skillsByCategory = new Map<string, CatalogCategory["items"]>();
    for (const skill of skills) {
      const entry = {
        ...skill,
        href: `${collection.href}/${skill.id}`,
        downloadUrl: skill.downloadUrl ?? `/api/work-skills/${skill.id}/download`,
        promptText: skillAgentCommand(skill.id, skill.title),
        promptLabel: "复制执行指令",
        optimizeCover: Boolean(skill.imageUrl?.startsWith("/api/work-skills/")),
        coverBackground: skill.bundled && !skill.customCover ? undefined : categoryBackgrounds.get(skill.categoryId),
      };
      const categorySkills = skillsByCategory.get(skill.categoryId);
      if (categorySkills) categorySkills.push(entry);
      else skillsByCategory.set(skill.categoryId, [entry]);
    }

    return collection.categories.map(({ id, name }) => ({
      id,
      name,
      items: skillsByCategory.get(id) ?? [],
    }));
  }, [collection, skills]);

  return (
    <ResourceCatalog
      title={collection.title}
      description={collection.description}
      allLabel="全部 Skills"
      searchPlaceholder="搜索 Skills…"
      categories={categories}
    />
  );
}
