import { confirmSkillOrder, skillOrderId, skillOrdersCollection } from "@/lib/skill-orders";
import { parseSkillPrice } from "@/lib/skill-price";
import { sendSkillReceipt } from "@/lib/skill-receipts";
import { verifySkillZpayNotification } from "@/lib/skill-zpay";

export const dynamic = "force-dynamic";

async function notify(request: Request) {
  const fields = new URL(request.url).searchParams;
  if (request.method === "POST") {
    if (!request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")
        || Number(request.headers.get("content-length")) > 4096) return new Response("fail", { status: 400 });
    const body = await request.text();
    if (body.length > 4096) return new Response("fail", { status: 400 });
    for (const [key, value] of new URLSearchParams(body)) fields.append(key, value);
  }
  const params = Object.fromEntries(fields);
  if ([...fields.keys()].length !== Object.keys(params).length || !verifySkillZpayNotification(params)) {
    return new Response("fail", { status: 400 });
  }
  if (params.trade_status !== "TRADE_SUCCESS") return new Response("success");
  if (!skillOrderId(params.out_trade_no) || params.type !== "alipay") return new Response("fail", { status: 400 });
  try {
    const order = await (await skillOrdersCollection()).findOne({ _id: params.out_trade_no });
    if (!order || parseSkillPrice(params.money) !== order.priceFen) return new Response("fail", { status: 400 });

    const current = await confirmSkillOrder(order);
    if (current.status === "pending") return new Response("fail", { status: 503 });
    if (current.status === "paid") void sendSkillReceipt(current._id).catch(() => {});
    return new Response("success");
  } catch {
    return new Response("fail", { status: 503 });
  }
}

export { notify as GET, notify as POST };
