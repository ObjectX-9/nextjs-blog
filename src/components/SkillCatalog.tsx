"use client";

import { useEffect, useMemo, useState } from "react";
import ResourceCatalog, { type CatalogCategory } from "@/components/ResourceCatalog";
import type { SkillCollectionConfig } from "@/config/work-skills";
import { getUploadedWorkSkills, type UploadedSkill } from "@/app/business/work-skills";

export default function SkillCatalog({ collection }: { collection: SkillCollectionConfig }) {
  const [uploadedSkills, setUploadedSkills] = useState<UploadedSkill[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    void getUploadedWorkSkills(controller.signal)
      .then((skills) => {
        if (!controller.signal.aborted) setUploadedSkills(skills);
      })
      .catch((error) => {
        if (!controller.signal.aborted) console.error(error);
      });
    return () => controller.abort();
  }, []);

  const categories = useMemo(() => {
    const uploadedByCategory = new Map<string, CatalogCategory["items"]>();
    for (const skill of uploadedSkills) {
      const entry = {
        ...skill,
        href: `${collection.href}/${skill.id}`,
        downloadUrl: `/api/work-skills/${skill.id}/download`,
        optimizeCover: Boolean(skill.imageUrl?.startsWith("/api/work-skills/")),
      };
      const categorySkills = uploadedByCategory.get(skill.categoryId);
      if (categorySkills) categorySkills.push(entry);
      else uploadedByCategory.set(skill.categoryId, [entry]);
    }

    return collection.categories.map(({ id, name, skills }) => ({
      id,
      name,
      items: [
        ...(uploadedByCategory.get(id) ?? []),
        ...skills.map((skill) => ({
          ...skill,
          href: `${collection.href}/${skill.id}`,
          imageUrl: skill.imageUrl ?? (collection.defaultExampleAssets ? `${collection.href}/${skill.id}/cover.png` : undefined),
          downloadUrl: skill.downloadUrl ?? (collection.defaultExampleAssets ? `${collection.href}/${skill.id}/${skill.id}.zip` : undefined),
        })),
      ],
    }));
  }, [collection, uploadedSkills]);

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
