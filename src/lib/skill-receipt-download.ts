import { createHmac, timingSafeEqual } from "node:crypto";

const validitySeconds = 24 * 60 * 60;

function secret() {
  const value = process.env.SKILL_EMAIL_CODE_SECRET?.trim();
  return value && value.length >= 32 ? value : undefined;
}

function signature(key: string, orderId: string, expires: string) {
  return createHmac("sha256", key).update(`skill-receipt-download:v1:${orderId}:${expires}`).digest();
}

export function skillReceiptDownloadEnabled() {
  return Boolean(secret());
}

export function createSkillReceiptDownload(orderId: string, now: Date) {
  const key = secret();
  if (!key) return null;
  const expires = String(Math.floor(now.getTime() / 1000) + validitySeconds);
  const token = `${expires}.${signature(key, orderId, expires).toString("hex")}`;
  return { token, expiresAt: new Date(Number(expires) * 1000) };
}

export function verifySkillReceiptDownload(orderId: string, token: string) {
  const key = secret();
  const parts = /^(\d{10})\.([a-f0-9]{64})$/.exec(token);
  if (!key || !parts || Number(parts[1]) * 1000 <= Date.now()) return false;
  return timingSafeEqual(signature(key, orderId, parts[1]), Buffer.from(parts[2], "hex"));
}
