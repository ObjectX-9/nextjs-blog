import { getPublicContent } from "@/lib/public-content";
import ProductsView from "./ProductsView";

export const dynamic = "force-dynamic";

export default async function ProductsPage() {
  const { groups, values } = await getPublicContent("fitness-cat");
  const { pageTitle, matchTitle, title, description, url, linkLabel, imageAlt, customLabel } = values;
  const screens = groups.flatMap(({ entry }) => {
    if (entry?.role !== "product-screen") return [];
    const { id } = entry;
    return [{
      id,
      label: values[`${id}-label`],
      description: values[`${id}-description`],
      image: values[`${id}-image`],
      imageAlt: values[`${id}-imageAlt`],
      gif: values[`${id}-gif`] || undefined,
    }];
  });

  return <ProductsView pageTitle={pageTitle} matchTitle={matchTitle} showcase={{ title, description, url, linkLabel, imageAlt, customLabel, screens }} />;
}
