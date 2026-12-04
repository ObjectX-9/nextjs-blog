import { Suspense } from "react";
import { materialCategories } from "@/app/ai-practice/generation";
import MaterialsLoading from "../MaterialsLoading";
import MaterialsPage from "../MaterialsPage";

export const dynamic = "force-dynamic";

export default function MaterialCategoryPage({ params }: { params: { category: string } }) {
  const categoryId = params.category;
  if (!materialCategories.some(({ id }) => id === categoryId)) {
    return <MaterialsPage categoryId={categoryId} />;
  }
  return (
    <Suspense fallback={<MaterialsLoading categoryId={categoryId} />}>
      <MaterialsPage categoryId={categoryId} />
    </Suspense>
  );
}
