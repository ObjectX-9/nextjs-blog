import { NextResponse } from "next/server";
import { checkSkillOrderPayment, currentSkillBuyerContext, findBuyerSkillOrder, skillOrderId } from "@/lib/skill-orders";
import { sendSkillReceipt, skillReceiptDelivery } from "@/lib/skill-receipts";
import { isSkillStorePost } from "@/lib/skill-zpay";

type Context = { params: { id: string } };

export const dynamic = "force-dynamic";

async function orderStatus(request: Request, { params }: Context) {
  const check = request.method === "POST";
  if (check && !isSkillStorePost(request)) return NextResponse.json({ error: "无效请求来源" }, { status: 403 });
  const order = skillOrderId(params.id) ? await findBuyerSkillOrder(params.id, await currentSkillBuyerContext()) : null;
  if (!order) return NextResponse.json({ error: "订单不存在" }, { status: 404 });

  try {
    const current = check ? await checkSkillOrderPayment(order) : order;
    if (check && current.status === "paid") void sendSkillReceipt(current._id).catch(() => {});
    return NextResponse.json({ status: current.status, receipt: skillReceiptDelivery(current) }, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return NextResponse.json({ error: "暂时无法确认付款，订单会保留，请稍后查单" }, { status: 503 });
  }
}

export { orderStatus as GET, orderStatus as POST };
