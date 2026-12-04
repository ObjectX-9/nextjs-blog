import { NextResponse } from "next/server";
import { claimSkillOrder, createSkillBuyer, setSkillBuyer, skillOrderId } from "@/lib/skill-orders";
import { skillStoreOrigin } from "@/lib/skill-zpay";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  // Let the buyer confirm after opening the email. Link previews cannot claim the purchase.
  const { searchParams } = new URL(request.url);
  const order = searchParams.get("order");
  const token = searchParams.get("token") ?? "";
  if (!skillOrderId(order) || !/^[a-f0-9]{64}$/.test(token)) {
    return NextResponse.redirect(new URL("/vertical-skills/orders?claim=expired", skillStoreOrigin()), {
      headers: { "Referrer-Policy": "no-referrer", "Cache-Control": "private, no-store" },
    });
  }
  return new Response(`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>领取 Skill 下载权限</title><style>body{font:16px system-ui;color:#20242b;max-width:28rem;margin:12vh auto;padding:1rem}button{background:#18181b;color:white;border:0;border-radius:8px;padding:.8rem 1rem;cursor:pointer;font:inherit}</style><h1>领取 Skill 下载权限</h1><p>确认后，即可在此浏览器访问已付款的订单。</p><form method="post" action="/api/skill-orders/claim"><input type="hidden" name="order" value="${order}"><input type="hidden" name="token" value="${token}"><button type="submit">确认领取</button></form></html>`, {
    headers: {
      "Content-Type": "text/html; charset=utf-8", "Referrer-Policy": "no-referrer", "Cache-Control": "private, no-store",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'",
    },
  });
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const fromReceiptPage = (origin === null || origin === "null") && request.headers.get("sec-fetch-site") === "same-origin";
  if (origin !== skillStoreOrigin() && !fromReceiptPage) return new Response(null, { status: 403 });
  const form = await request.formData().catch(() => null);
  const order = form?.get("order");
  const token = form?.get("token");
  const buyer = createSkillBuyer();
  const claimed = skillOrderId(order) && typeof token === "string" && await claimSkillOrder(order, token, buyer);
  const path = claimed ? `/vertical-skills/orders/${order}` : "/vertical-skills/orders?claim=expired";
  const response = NextResponse.redirect(new URL(path, skillStoreOrigin()), {
    status: 303, headers: { "Referrer-Policy": "no-referrer", "Cache-Control": "private, no-store" },
  });
  if (claimed) setSkillBuyer(response, buyer, request);
  return response;
}
