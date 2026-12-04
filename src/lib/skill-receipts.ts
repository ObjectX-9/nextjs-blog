import { skillPurchaseEmail } from "@/lib/skill-email-templates";
import { sendSkillEmail, skillEmailEnabled } from "@/lib/skill-email";
import { skillOrdersCollection } from "@/lib/skill-orders";
import { skillPriceAmount } from "@/lib/skill-price";
import { createSkillReceiptDownload, skillReceiptDownloadEnabled } from "@/lib/skill-receipt-download";
import { skillStoreOrigin } from "@/lib/skill-zpay";

export function skillReceiptEmailEnabled() {
  return skillEmailEnabled() && skillReceiptDownloadEnabled();
}

export async function sendSkillReceipt(orderId: string, recoveryEmail?: string) {
  if (!skillEmailEnabled()) return;

  const now = new Date();
  const receiptDownload = createSkillReceiptDownload(orderId, now);
  if (!receiptDownload) return;
  const orders = await skillOrdersCollection();
  const order = await orders.findOneAndUpdate({
    _id: orderId,
    status: "paid",
    ...(recoveryEmail
      ? { email: recoveryEmail }
      : { receiptSentAt: { $exists: false } }),
    $or: [{ receiptAttemptedAt: { $exists: false } }, { receiptAttemptedAt: { $lt: new Date(now.getTime() - 60_000) } }],
  }, { $set: { receiptAttemptedAt: now } }, { returnDocument: "after" });
  if (!order) return;

  const origin = skillStoreOrigin();
  const downloadUrl = new URL(`/vertical-skills/orders/${orderId}/download`, origin);
  downloadUrl.searchParams.set("token", receiptDownload.token);
  const recoveryUrl = new URL("/vertical-skills/orders?receipt=recover#recover-receipt", origin);

  await sendSkillEmail(order.email, skillPurchaseEmail({
    product: order.title,
    amount: `¥${skillPriceAmount(order.priceFen)}`,
    email: order.email,
    createdAt: order.createdAt,
    paidAt: order.paidAt,
    tradeNo: order.tradeNo,
    orderId,
    downloadUrl: downloadUrl.href,
    downloadExpiresAt: receiptDownload.expiresAt,
    recoveryUrl: recoveryUrl.href,
  }));
  await orders.updateOne({ _id: orderId, receiptAttemptedAt: now }, { $set: { receiptSentAt: new Date() } });
}
