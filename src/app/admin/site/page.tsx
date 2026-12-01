import { Suspense } from "react";
import { redirect } from "next/navigation";
import type { ISite } from "@/app/model/site";
import { getDb } from "@/lib/mongodb";
import { verifyAdmin } from "@/utils/auth";
import SiteManagement from "./SiteManagement";
import type { SiteWithId } from "./types";

export const dynamic = "force-dynamic";

async function InitialSiteManagement() {
  if (!(await verifyAdmin())) redirect("/login");

  let initialSite: SiteWithId | undefined;
  try {
    const db = await getDb();
    const site = await db.collection<ISite>("sites").findOne({}, { maxTimeMS: 1000 });
    if (site) initialSite = JSON.parse(JSON.stringify(site));
  } catch {
    // The client can retry loading the site through the existing API.
  }

  return <SiteManagement initialSite={initialSite} />;
}

export default function SiteManagementPage() {
  return (
    <Suspense fallback={
      <div className="admin-settings-panel" role="status" aria-label="正在加载网站信息">
        <div className="h-64 animate-pulse rounded-lg bg-muted" />
      </div>
    }>
      <InitialSiteManagement />
    </Suspense>
  );
}
