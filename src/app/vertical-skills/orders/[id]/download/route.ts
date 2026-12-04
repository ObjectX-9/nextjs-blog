import { NextResponse } from "next/server";
import { currentSkillBuyerContext, findBuyerSkillOrder, skillOrderId, skillOrdersCollection } from "@/lib/skill-orders";
import { verifySkillReceiptDownload } from "@/lib/skill-receipt-download";
import { skillStoreOrigin } from "@/lib/skill-zpay";
import { skillArchiveDownload } from "@/lib/work-skill-archive";
import { workSkillId, workSkillsCollection } from "@/lib/work-skills";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: { id: string } }) {
  const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
  if (!skillOrderId(params.id)) return new NextResponse(null, { status: 404, headers });

  const token = new URL(request.url).searchParams.get("token");
  if (token !== null) {
    if (verifySkillReceiptDownload(params.id, token)) {
      const order = await (await skillOrdersCollection()).findOne(
        { _id: params.id, status: "paid" }, { projection: { skillId: 1 } },
      );
      if (!order) return new NextResponse("该订单目前无法下载。", { status: 404, headers });
      const skill = await (await workSkillsCollection()).findOne(
        { _id: workSkillId(order.skillId) }, { projection: { filename: 1, archive: 1 } },
      );
      if (!skill) return new NextResponse("此 Skill 的 ZIP 暂不可用。", { status: 404, headers });
      return skillArchiveDownload(skill.filename, skill.archive.value());
    }
    return NextResponse.redirect(new URL("/vertical-skills/orders?claim=expired#recover-receipt", skillStoreOrigin()), {
      status: 303, headers,
    });
  }

  const order = await findBuyerSkillOrder(params.id, await currentSkillBuyerContext());
  const destination = order?.status === "paid"
    ? `/api/work-skills/${encodeURIComponent(order.skillId)}/download`
    : `/vertical-skills/orders/${params.id}`;
  return NextResponse.redirect(new URL(destination, skillStoreOrigin()), { status: 303, headers });
}
