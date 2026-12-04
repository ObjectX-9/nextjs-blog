"use client";

import { useEffect, useMemo, useState } from "react";
import ResourceCatalog, { type CatalogCategory } from "@/components/ResourceCatalog";
import type { SkillCollection } from "@/lib/work-skills";
import { getCatalogSkills, skillCoverBackgrounds, type CatalogSkill } from "@/app/business/work-skills";
import { skillAgentCommand } from "@/lib/skill-agent-command";
import { skillPriceAmount } from "@/lib/skill-price";

export default function SkillCatalog({ collection }: { collection: SkillCollection }) {
  const isProductCatalog = collection.href === "/vertical-skills";
  const [skills, setSkills] = useState<CatalogSkill[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    void getCatalogSkills(controller.signal)
      .then((skills) => {
        if (!controller.signal.aborted) setSkills(skills);
      })
      .catch((error) => {
        if (!controller.signal.aborted) console.error(error);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const categories = useMemo(() => {
    const categoryBackgrounds = new Map(collection.categories.map(({ id, name }, index) =>
      [id, { name, background: skillCoverBackgrounds[index % skillCoverBackgrounds.length] }] as const,
    ));
    const skillsByCategory = new Map<string, CatalogCategory["items"]>();
    for (const skill of skills) {
      const requiresPurchase = Boolean(skill.priceFen || skill.purchasePending);
      const category = categoryBackgrounds.get(skill.categoryId);
      const entry = {
        ...skill,
        href: `${collection.href}/${skill.id}`,
        product: isProductCatalog ? {
          category: category?.name,
          price: skill.priceFen ? `¥${skillPriceAmount(skill.priceFen)}` : undefined,
          purchasePending: skill.purchasePending,
        } : undefined,
        downloadUrl: requiresPurchase ? undefined : skill.downloadUrl ?? `/api/work-skills/${skill.id}/download`,
        promptText: requiresPurchase ? undefined : skillAgentCommand(skill.id, skill.title),
        promptLabel: "复制执行指令",
        optimizeCover: Boolean(skill.imageUrl?.startsWith("/api/work-skills/")),
        coverBackground: skill.bundled && !skill.customCover ? undefined : category?.background,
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
  }, [collection, isProductCatalog, skills]);

  return (
    <ResourceCatalog
      title={collection.title}
      description={collection.description}
      allLabel="全部 Skills"
      searchPlaceholder="搜索 Skills…"
      productCatalog={isProductCatalog}
      ordersHref={isProductCatalog ? "/vertical-skills/orders" : undefined}
      categories={categories}
      loading={loading}
      framedCovers
    />
  );
}
