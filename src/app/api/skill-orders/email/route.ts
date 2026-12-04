import { NextResponse } from "next/server";
import { normalizeSkillBuyerEmail, requestSkillEmailCode, revokeSkillSession, setSkillSession, verifySkillEmailCode } from "@/lib/skill-buyer-auth";
import { clearSkillBuyer } from "@/lib/skill-orders";
import { isSkillStorePost } from "@/lib/skill-zpay";

export async function POST(request: Request) {
  if (!isSkillStorePost(request)) return NextResponse.json({ error: "无效请求来源" }, { status: 403 });
  if (Number(request.headers.get("content-length")) > 2048) return NextResponse.json({ error: "请求过大" }, { status: 413 });
  const data = await request.json().catch(() => null);
  const headers = { "Cache-Control": "private, no-store" };
  try {
    if (data?.action === "logout") {
      await revokeSkillSession();
      const response = NextResponse.json({ ok: true }, { headers });
      setSkillSession(response, "", request);
      clearSkillBuyer(response);
      return response;
    }

    const email = normalizeSkillBuyerEmail(data?.email);
    if (!email) return NextResponse.json({ error: "请输入有效的邮箱地址" }, { status: 400, headers });
    if (data.action === "request") {
      const ip = (request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for")?.split(",").at(-1) || "local").trim();
      const challenge = await requestSkillEmailCode(email, ip);
      if (challenge === "unavailable") return NextResponse.json({ error: "邮箱登录暂未开放" }, { status: 503, headers });
      if (challenge === "limited") return NextResponse.json({ error: "发送过于频繁，请稍后重试" }, { status: 429, headers });
      return NextResponse.json({ challenge, resendAfterSeconds: 60 }, { headers });
    }
    if (data.action === "verify") {
      const token = await verifySkillEmailCode(email, data.challenge, data.code);
      if (!token) return NextResponse.json({ error: "验证码无效或已过期，请重试或重新获取" }, { status: 400, headers });
      const response = NextResponse.json({ ok: true }, { headers });
      setSkillSession(response, token, request);
      return response;
    }
    return NextResponse.json({ error: "无效操作" }, { status: 400, headers });
  } catch {
    return NextResponse.json({ error: "邮箱服务暂不可用，请稍后重试" }, { status: 503, headers });
  }
}
