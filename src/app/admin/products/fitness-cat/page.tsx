import PublicContentForm from "@/app/admin/components/PublicContentForm";
import { getContentGroups } from "@/lib/public-content";

export const dynamic = "force-dynamic";

export default async function FitnessCatAdminPage() {
  const groups = await getContentGroups("fitness-cat");
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">健身猫展示设置</h1>
      <PublicContentForm section="fitness-cat" groups={groups} />
    </div>
  );
}
