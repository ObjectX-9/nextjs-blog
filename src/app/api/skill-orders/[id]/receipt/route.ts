import { NextResponse } from "next/server";
import { currentSkillBuyerContext, findBuyerSkillOrder, skillOrderId } from "@/lib/skill-orders";
import { sendSkillReceipt, skillReceiptDelivery, skillReceiptEmailEnabled } from "@/lib/skill-receipts";
import { isSkillStorePost } from "@/lib/skill-zpay";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: { id: string } }) {
  const headers = { "Cache-Control": "private, no-store" };
  if (!isSkillStorePost(request)) return NextResponse.json({ error: "无效请求来源" }, { status: 403, headers });
  try {
    const buyer = await currentSkillBuyerContext();
    const order = skillOrderId(params.id) ? await findBuyerSkillOrder(params.id, buyer) : null;
    if (!order) return NextResponse.json({ error: "订单不存在" }, { status: 404, headers });
    if (order.status !== "paid") return NextResponse.json({ error: "此订单目前无法发送购买凭证" }, { status: 409, headers });
    if (!skillReceiptEmailEnabled()) return NextResponse.json({ error: "邮件服务暂不可用，请稍后重试" }, { status: 503, headers });
    const remaining = Math.ceil(((order.receiptAttemptedAt?.getTime() ?? 0) + 60_000 - Date.now()) / 1000);
    if (remaining > 0) return NextResponse.json({ error: "请稍候再重发", receipt: skillReceiptDelivery(order) }, {
      status: 429, headers: { ...headers, "Retry-After": String(remaining) },
    });

    // SMTP failures are persisted by sendSkillReceipt for the automatic retry worker.
    await sendSkillReceipt(order._id, order.email).catch(() => {});
    const current = await findBuyerSkillOrder(order._id, buyer);
    if (!current) return NextResponse.json({ error: "订单不存在" }, { status: 404, headers });
    return NextResponse.json({ status: current.status, receipt: skillReceiptDelivery(current) }, { headers });
  } catch {
    return NextResponse.json({ error: "暂时无法发送购买凭证，请稍后重试" }, { status: 503, headers });
  }
}
