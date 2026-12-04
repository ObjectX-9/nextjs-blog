import { NextResponse } from "next/server";
import { currentSkillBuyerContext, startSkillOrder } from "@/lib/skill-orders";
import { isSkillStorePost, skillZpayConfig } from "@/lib/skill-zpay";

export async function POST(request: Request) {
  if (!isSkillStorePost(request)) return NextResponse.json({ error: "无效下单来源" }, { status: 403 });
  if (!skillZpayConfig()) return NextResponse.json({ error: "支付宝网页支付暂未开放" }, { status: 503 });

  const body = await request.json().catch(() => null);
  const skillId = body?.skillId;
  if (typeof skillId !== "string" || !/^[a-f0-9]{24}$/.test(skillId)) {
    return NextResponse.json({ error: "请选择有效的商品" }, { status: 400 });
  }

  if (body?.acceptedUsage !== true) {
    return NextResponse.json({ error: "请先阅读并确认购买与使用须知" }, { status: 400 });
  }

  const { account, guest } = await currentSkillBuyerContext();
  if (!account) return NextResponse.json({ error: "请先验证邮箱登录" }, {
    status: 401, headers: { "Cache-Control": "private, no-store" },
  });
  const order = await startSkillOrder(skillId, account, guest);
  if (!order) return NextResponse.json({ error: "该 Skill 暂不可购买" }, { status: 404 });

  return NextResponse.json({ href: `/vertical-skills/orders/${order._id}` }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
