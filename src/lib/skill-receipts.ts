import { randomBytes } from "node:crypto";
import { skillPurchaseEmail } from "@/lib/skill-email-templates";
import { sendSkillEmail, skillEmailEnabled } from "@/lib/skill-email";
import { skillOrderHash, skillOrdersCollection } from "@/lib/skill-orders";
import { skillPriceAmount } from "@/lib/skill-price";
import { skillStoreOrigin } from "@/lib/skill-zpay";

export const skillReceiptEmailEnabled = skillEmailEnabled;

export async function sendSkillReceipt(orderId: string, legacyEmail?: string) {
  if (!skillEmailEnabled()) return;

  const orders = await skillOrdersCollection();
  const now = new Date();
  const order = await orders.findOneAndUpdate({
    _id: orderId,
    status: "paid",
    ...(legacyEmail
      ? { email: legacyEmail, buyerId: { $exists: false } }
      : { receiptSentAt: { $exists: false } }),
    $or: [{ receiptAttemptedAt: { $exists: false } }, { receiptAttemptedAt: { $lt: new Date(now.getTime() - 60_000) } }],
  }, { $set: { receiptAttemptedAt: now } }, { returnDocument: "after" });
  if (!order) return;

  const origin = skillStoreOrigin();
  let downloadUrl = new URL(`/vertical-skills/orders/${orderId}/download`, origin).href;
  let recoveryUrl: string | undefined;
  if (!order.buyerId) {
    const token = randomBytes(32).toString("hex");
    const link = new URL("/api/skill-orders/claim", origin);
    link.search = new URLSearchParams({ order: orderId, token }).toString();
    await orders.updateOne({ _id: orderId, receiptAttemptedAt: now }, {
      $set: { receiptHash: skillOrderHash(token), receiptExpiresAt: new Date(now.getTime() + 60 * 60_000) },
    });
    downloadUrl = link.href;
    recoveryUrl = new URL("/vertical-skills/orders", origin).href;
  }

  await sendSkillEmail(order.email, skillPurchaseEmail({
    product: order.title,
    amount: `¥${skillPriceAmount(order.priceFen)}`,
    email: order.email,
    createdAt: order.createdAt,
    paidAt: order.paidAt,
    tradeNo: order.tradeNo,
    orderId, downloadUrl, recoveryUrl,
  }));
  await orders.updateOne({ _id: orderId, receiptAttemptedAt: now }, { $set: { receiptSentAt: new Date() } });
}
