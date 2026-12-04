import { createHash, timingSafeEqual } from "node:crypto";
import { parseSkillPrice, skillPriceAmount } from "@/lib/skill-price";

const gateway = "https://zpayz.cn";

export function skillStoreOrigin() {
  const url = new URL(process.env.SKILL_STORE_ORIGIN || "https://object-x.com.cn");
  const localDev = process.env.NODE_ENV === "development" && url.protocol === "http:" &&
    ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.protocol !== "https:" && !localDev) throw new Error("SKILL_STORE_ORIGIN 必须使用 HTTPS");
  return url.origin;
}

export function isSkillStorePost(request: Request) {
  const origin = request.headers.get("origin");
  return origin !== null && (origin === skillStoreOrigin()
    || (process.env.NODE_ENV !== "production" && origin === new URL(request.url).origin));
}

export function skillZpayConfig() {
  const pid = process.env.SKILL_ZPAY_PID?.trim();
  const key = process.env.SKILL_ZPAY_KEY?.trim();
  return pid && key ? { pid, key } : null;
}

function signZpay(params: Record<string, string>, key: string) {
  const signed = Object.keys(params)
    .filter((name) => name !== "sign" && name !== "sign_type" && params[name] !== "")
    .sort()
    .map((name) => `${name}=${params[name]}`)
    .join("&");
  return createHash("md5").update(signed + key, "utf8").digest("hex");
}

export function verifySkillZpayNotification(params: Record<string, string>) {
  const config = skillZpayConfig();
  if (!config || params.pid !== config.pid || !/^[a-f0-9]{32}$/i.test(params.sign ?? "")) return false;
  const expected = Buffer.from(signZpay(params, config.key), "hex");
  return timingSafeEqual(expected, Buffer.from(params.sign, "hex"));
}

export function skillCheckoutUrl(order: { _id: string; title: string; priceFen: number }) {
  const config = skillZpayConfig();
  if (!config) throw new Error("支付宝网页支付暂未开放");
  const origin = skillStoreOrigin();
  const params = {
    pid: config.pid,
    type: "alipay",
    out_trade_no: order._id,
    name: order.title.replace(/\s+/g, " ").trim(),
    money: skillPriceAmount(order.priceFen),
    notify_url: new URL("/api/skill-orders/zpay-notify", origin).href,
    return_url: new URL(`/vertical-skills/orders/${order._id}`, origin).href,
    sign_type: "MD5",
  };
  const url = new URL("/submit.php", gateway);
  url.search = new URLSearchParams({ ...params, sign: signZpay(params, config.key) }).toString();
  return url.href;
}

export async function queryPaidSkillOrder(orderId: string, priceFen: number) {
  const config = skillZpayConfig();
  if (!config) throw new Error("支付宝网页支付暂未开放");
  const url = new URL("/api.php", gateway);
  url.search = new URLSearchParams({ act: "order", pid: config.pid, key: config.key, out_trade_no: orderId }).toString();
  const response = await fetch(url, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(3000) });
  if (!response.ok) throw new Error("ZPAY 查单暂不可用");
  const data = await response.json() as {
    code?: number | string; status?: number | string; trade_no?: string; out_trade_no?: string;
    money?: number | string; pid?: string | number; type?: string;
  };
  // An order that has just been opened may not exist at the gateway yet.
  if (Number(data.code) !== 1 || Number(data.status) !== 1) return null;
  if (data.out_trade_no !== orderId || typeof data.trade_no !== "string" || !data.trade_no
      || (data.pid != null && String(data.pid) !== config.pid) || (data.type && data.type !== "alipay")
      || parseSkillPrice(String(data.money ?? "")) !== priceFen) {
    throw new Error("ZPAY 返回的订单资料与购买记录不一致");
  }
  return data.trade_no;
}

export async function refundSkillZpayOrder(order: { _id: string; tradeNo?: string; priceFen: number }) {
  const config = skillZpayConfig();
  if (!config || !order.tradeNo) throw new Error("缺少退款配置或交易凭证");
  const body = new URLSearchParams({
    pid: config.pid, key: config.key, trade_no: order.tradeNo, money: skillPriceAmount(order.priceFen),
  });
  const response = await fetch(new URL("/api.php?act=refund", gateway), {
    method: "POST", body, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(7000),
  });
  if (!response.ok) throw new Error("ZPAY 未确认退款结果");
  const result = await response.json() as { code?: number | string };
  const code = Number(result.code);
  if (!Number.isInteger(code) || result.code == null) throw new Error("ZPAY 未确认退款结果");
  return code === 1;
}
