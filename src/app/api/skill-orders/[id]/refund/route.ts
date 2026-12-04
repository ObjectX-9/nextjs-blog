import { NextResponse } from "next/server";
import { verifyAdmin } from "@/utils/auth";
import { refundSkillOrder, skillOrderId } from "@/lib/skill-orders";
import { isSkillStorePost } from "@/lib/skill-zpay";

export async function POST(request: Request, { params }: { params: { id: string } }) {
  if (!isSkillStorePost(request) || !(await verifyAdmin())) return NextResponse.json({ error: "需要管理员权限" }, { status: 403 });
  if (!skillOrderId(params.id)) return NextResponse.json({ error: "无效订单号" }, { status: 400 });
  try {
    const result = await refundSkillOrder(params.id);
    if (result === "unavailable") return NextResponse.json({ error: "订单当前不可退款" }, { status: 409 });
    if (result === "rejected") return NextResponse.json({ error: "ZPAY 拒绝退款，请在商户后台核实" }, { status: 502 });
    return NextResponse.json({ status: "refunded" });
  } catch {
    return NextResponse.json({ error: "退款结果待确认，请在 ZPAY 商户后台核实" }, { status: 502 });
  }
}
