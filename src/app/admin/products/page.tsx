import ProjectAdmin from "@/app/admin/projects/ProjectAdmin";
import { getPublicContent } from "@/lib/public-content";

export const dynamic = "force-dynamic";

export default async function ProductsAdminPage() {
  const { groups, values } = await getPublicContent("fitness-cat");
  const firstScreen = groups.find(({ entry }) => entry?.role === "product-screen")?.entry;
  return (
    <ProjectAdmin
      productsOnly
      productShowcase={{
        matchTitle: values.matchTitle,
        title: values.title,
        description: values.description,
        imageUrl: firstScreen ? values[`${firstScreen.id}-image`] : undefined,
      }}
    />
  );
}
