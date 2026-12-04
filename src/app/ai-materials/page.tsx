import { Suspense } from "react";
import MaterialsLoading from "./MaterialsLoading";
import MaterialsPage from "./MaterialsPage";

export const dynamic = "force-dynamic";

export default function AllMaterialsPage() {
  return <Suspense fallback={<MaterialsLoading />}><MaterialsPage /></Suspense>;
}
