import { skillPurchaseEmail } from "@/lib/skill-email-templates";
import { sendSkillEmail, skillEmailEnabled } from "@/lib/skill-email";
import { skillOrdersCollection } from "@/lib/skill-order-store";
import type { SkillOrder } from "@/lib/skill-orders";
import { skillPriceAmount } from "@/lib/skill-price";
import { createSkillReceiptDownload, skillReceiptDownloadEnabled } from "@/lib/skill-receipt-download";
import { skillStoreOrigin } from "@/lib/skill-zpay";

export function skillReceiptEmailEnabled() {
  return skillEmailEnabled() && skillReceiptDownloadEnabled();
}

export type SkillReceiptDelivery = {
  state: "waiting" | "sending" | "retrying" | "sent" | "unavailable";
  email: string;
  sentAt?: string;
  nextAttemptAt?: string;
  resendAt?: string;
};

export function skillReceiptDelivery(order: SkillOrder): SkillReceiptDelivery {
  const delivery: SkillReceiptDelivery = {
    state: "waiting",
    email: order.email,
    sentAt: order.receiptSentAt?.toISOString(),
    nextAttemptAt: order.receiptNextAttemptAt?.toISOString(),
    resendAt: order.receiptAttemptedAt && new Date(order.receiptAttemptedAt.getTime() + 60_000).toISOString(),
  };
  if (!order.receiptPending && order.receiptSentAt) delivery.state = "sent";
  else if (!skillReceiptEmailEnabled()) delivery.state = "unavailable";
  else if (order.receiptNextAttemptAt) delivery.state = "retrying";
  else if (order.receiptAttemptedAt && order.receiptAttemptedAt.getTime() > Date.now() - 60_000) delivery.state = "sending";
  return delivery;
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
    ...(recoveryEmail ? { email: recoveryEmail } : {}),
    $and: [
      ...(recoveryEmail ? [] : [
        { $or: [{ receiptSentAt: { $exists: false } }, { receiptPending: true }] },
        { $or: [{ receiptNextAttemptAt: { $exists: false } }, { receiptNextAttemptAt: { $lte: now } }] },
      ]),
      { $or: [{ receiptAttemptedAt: { $exists: false } }, { receiptAttemptedAt: { $lt: new Date(now.getTime() - 60_000) } }] },
    ],
  }, {
    $set: { receiptAttemptedAt: now, receiptPending: true },
    $inc: { receiptAttempts: 1 },
  }, { returnDocument: "after" });
  if (!order) return;

  try {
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
    await orders.updateOne({ _id: orderId, receiptAttemptedAt: now }, {
      $set: { receiptSentAt: new Date() },
      $unset: { receiptPending: "", receiptNextAttemptAt: "", receiptAttempts: "" },
    });
  } catch (error) {
    const delays = [60_000, 5 * 60_000, 15 * 60_000, 60 * 60_000];
    const delay = delays[Math.min((order.receiptAttempts ?? 1) - 1, delays.length - 1)];
    await orders.updateOne({ _id: orderId, receiptAttemptedAt: now }, {
      $set: { receiptNextAttemptAt: new Date(Date.now() + delay) },
    });
    console.error("Skills 购买凭证发送失败，已安排自动重试", { orderId });
    throw error;
  }
}

export function startSkillReceiptRetries() {
  if (!skillReceiptEmailEnabled()) return;
  const state = globalThis as typeof globalThis & { skillReceiptRetryTimer?: ReturnType<typeof setInterval> };
  if (state.skillReceiptRetryTimer) return;
  let running = false;
  async function retryPendingReceipts() {
    if (running) return;
    running = true;
    try {
      const now = new Date();
      const pending = await (await skillOrdersCollection()).find({
        status: "paid",
        $and: [
          { $or: [{ receiptSentAt: { $exists: false } }, { receiptPending: true }] },
          { $or: [{ receiptNextAttemptAt: { $exists: false } }, { receiptNextAttemptAt: { $lte: now } }] },
          { $or: [{ receiptAttemptedAt: { $exists: false } }, { receiptAttemptedAt: { $lt: new Date(now.getTime() - 60_000) } }] },
        ],
      }, { projection: { _id: 1 } }).sort({ receiptAttemptedAt: 1 }).limit(20).toArray();
      for (const order of pending) {
        // Failures remain in MongoDB for the next scheduled attempt, including after a restart.
        await sendSkillReceipt(order._id).catch(() => {});
      }
    } catch {
      console.error("Skills 购买凭证重试任务暂不可用，将在下一轮重试");
    } finally {
      running = false;
    }
  }
  state.skillReceiptRetryTimer = setInterval(() => { void retryPendingReceipts(); }, 60_000);
  state.skillReceiptRetryTimer.unref();
  void retryPendingReceipts();
}
