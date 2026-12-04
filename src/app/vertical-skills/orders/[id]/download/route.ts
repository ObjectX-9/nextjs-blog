import { NextResponse } from "next/server";
import { currentSkillBuyerContext, findBuyerSkillOrder, skillOrderId } from "@/lib/skill-orders";
import { skillStoreOrigin } from "@/lib/skill-zpay";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
  if (!skillOrderId(params.id)) return new NextResponse(null, { status: 404, headers });

  const order = await findBuyerSkillOrder(params.id, await currentSkillBuyerContext());
  const destination = order?.status === "paid"
    ? `/api/work-skills/${encodeURIComponent(order.skillId)}/download`
    : `/vertical-skills/orders/${params.id}`;
  return NextResponse.redirect(new URL(destination, skillStoreOrigin()), { status: 303, headers });
}
