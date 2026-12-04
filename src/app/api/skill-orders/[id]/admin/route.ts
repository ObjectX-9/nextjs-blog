import { NextResponse } from "next/server";
import { verifyAdmin } from "@/utils/auth";
import { checkSkillOrderPayment, skillOrderId, skillOrdersCollection } from "@/lib/skill-orders";
import { sendSkillReceipt } from "@/lib/skill-receipts";
import { isSkillStorePost } from "@/lib/skill-zpay";

export async function POST(request: Request, { params }: { params: { id: string } }) {
  if (!isSkillStorePost(request) || !(await verifyAdmin())) return NextResponse.json({ error: "需要管理员权限" }, { status: 403 });
  if (!skillOrderId(params.id)) return NextResponse.json({ error: "无效订单号" }, { status: 400 });
  const body = await request.json().catch(() => null);
  const orders = await skillOrdersCollection();
  const order = await orders.findOne({ _id: params.id });
  if (!order) return NextResponse.json({ error: "订单不存在" }, { status: 404 });

  if (body?.action === "record-refunded" || body?.action === "restore-paid") {
    const result = await orders.updateOne({
      _id: order._id, status: "refund_pending", refundStartedAt: { $lt: new Date(Date.now() - 60_000) },
    }, body.action === "record-refunded"
      ? { $set: { status: "refunded", refundedAt: new Date() } }
      : { $set: { status: "paid" }, $unset: { refundStartedAt: "" } });
    if (!result.matchedCount) return NextResponse.json({ error: "订单状态已变化，或退款刚发起，请稍后核对" }, { status: 409 });
    return NextResponse.json({ status: body.action === "record-refunded" ? "refunded" : "paid" });
  }

  if (body?.action !== "check") return NextResponse.json({ error: "无效订单操作" }, { status: 400 });
  try {
    const current = await checkSkillOrderPayment(order);
    if (current.status === "paid") await sendSkillReceipt(current._id).catch(() => {});
    return NextResponse.json({ status: current.status });
  } catch {
    return NextResponse.json({ error: "ZPAY 暂时无法确认订单状态" }, { status: 503 });
  }
}
