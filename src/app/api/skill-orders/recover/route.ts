import { NextResponse } from "next/server";
import { normalizeSkillBuyerEmail } from "@/lib/skill-buyer-auth";
import { skillOrderId } from "@/lib/skill-orders";
import { sendSkillReceipt, skillReceiptEmailEnabled } from "@/lib/skill-receipts";
import { isSkillStorePost } from "@/lib/skill-zpay";

export async function POST(request: Request) {
  if (!isSkillStorePost(request)) return NextResponse.json({ error: "无效请求来源" }, { status: 403 });
  if (!skillReceiptEmailEnabled()) return NextResponse.json({ error: "邮箱找回暂未开放" }, { status: 503 });
  const body = await request.json().catch(() => null);
  const email = normalizeSkillBuyerEmail(body?.email);
  const id = typeof body?.orderId === "string" ? body.orderId.trim().toLowerCase() : "";
  if (!skillOrderId(id) || !email) return NextResponse.json({ error: "请填写订单号和购买邮箱" }, { status: 400 });

  // The same response covers mismatches and sent receipts.
  void sendSkillReceipt(id, email).catch(() => {});
  return NextResponse.json({ ok: true });
}
