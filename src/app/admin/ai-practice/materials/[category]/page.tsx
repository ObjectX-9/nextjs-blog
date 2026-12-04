import MaterialsAdminPage from "../MaterialsAdminPage";

export const dynamic = "force-dynamic";

export default function MaterialCategoryAdminPage({ params }: { params: { category: string } }) {
  return <MaterialsAdminPage categoryId={params.category} />;
}
