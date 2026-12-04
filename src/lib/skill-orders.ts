import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import type { Filter } from "mongodb";
import { currentSkillAccount, type SkillAccount } from "@/lib/skill-buyer-auth";
import { getDb } from "@/lib/mongodb";
import { skillOrdersCollection } from "@/lib/skill-order-store";
import { getSkillCollection, workSkillId, workSkillsCollection } from "@/lib/work-skills";
import { queryPaidSkillOrder, refundSkillZpayOrder, skillZpayConfig } from "@/lib/skill-zpay";

export type SkillOrderStatus = "pending" | "paid" | "refund_pending" | "refunded";
export interface SkillOrder {
  _id: string;
  buyerId?: string;
  buyerHash?: string;
  email: string;
  skillId: string;
  title: string;
  priceFen: number;
  status: SkillOrderStatus;
  createdAt: Date;
  tradeNo?: string;
  paidAt?: Date;
  refundedAt?: Date;
  lastCheckedAt?: Date;
  refundStartedAt?: Date;
  receiptAttemptedAt?: Date;
  receiptSentAt?: Date;
  receiptPending?: boolean;
  receiptAttempts?: number;
  receiptNextAttemptAt?: Date;
  receiptHash?: string;
  receiptExpiresAt?: Date;
}

const buyerCookie = "skill_buyer";
const buyerPattern = /^[a-f0-9]{64}$/;
const orderPattern = /^sk[a-f0-9]{30}$/;

export function skillOrderId(value: unknown): value is string {
  return typeof value === "string" && orderPattern.test(value);
}

export function skillOrderHash(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export function currentSkillBuyer() {
  const value = cookies().get(buyerCookie)?.value;
  return value && buyerPattern.test(value) ? value : null;
}

export function createSkillBuyer() {
  return currentSkillBuyer() ?? randomBytes(32).toString("hex");
}

export function setSkillBuyer(response: NextResponse, buyer: string, request: Request) {
  response.cookies.set(buyerCookie, buyer, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" || request.url.startsWith("https:"),
    path: "/", maxAge: 60 * 60 * 24 * 365,
  });
}

export function clearSkillBuyer(response: NextResponse) {
  response.cookies.set(buyerCookie, "", { path: "/", maxAge: 0 });
}

export async function currentSkillBuyerContext() {
  return { account: await currentSkillAccount(), guest: currentSkillBuyer() };
}

type SkillBuyerContext = { account: SkillAccount | null; guest: string | null };

export { skillOrdersCollection } from "@/lib/skill-order-store";

async function skillOrderClaims() {
  return (await getDb()).collection<{ _id: string; buyerHash: string; orderId: string }>("skillOrderClaims");
}

async function claimedOrderIds(buyerHash: string) {
  const claims = await (await skillOrderClaims()).find({ buyerHash }, { projection: { orderId: 1 } }).toArray();
  return claims.map(({ orderId }) => orderId);
}

async function buyerOrderFilter({ account, guest }: SkillBuyerContext): Promise<Filter<SkillOrder> | null> {
  const matches: Filter<SkillOrder>[] = [];
  if (account) matches.push({ buyerId: account.id });
  if (guest) {
    const buyerHash = skillOrderHash(guest);
    const claimed = await claimedOrderIds(buyerHash);
    matches.push({
      buyerId: { $exists: false },
      ...(account ? { email: account.email } : {}),
      $or: [{ buyerHash }, { _id: { $in: claimed } }],
    });
  }
  return matches.length ? { $or: matches } : null;
}

export async function listBuyerSkillOrders(buyer: SkillBuyerContext) {
  const filter = await buyerOrderFilter(buyer);
  return filter ? (await skillOrdersCollection()).find(filter).sort({ createdAt: -1 }).limit(50).toArray() : [];
}

export async function findBuyerSkillOrder(orderId: string, buyer: SkillBuyerContext) {
  const filter = await buyerOrderFilter(buyer);
  return filter ? (await skillOrdersCollection()).findOne({ ...filter, _id: orderId }) : null;
}

export async function buyerOwnsSkill(skillId: string, buyer: SkillBuyerContext) {
  const filter = await buyerOrderFilter(buyer);
  return Boolean(filter && await (await skillOrdersCollection()).findOne(
    { ...filter, skillId, status: "paid" }, { projection: { _id: 1 } },
  ));
}

export async function claimSkillOrder(orderId: string, token: string, buyer: string) {
  if (!buyerPattern.test(token)) return false;
  const order = await (await skillOrdersCollection()).findOne({
    _id: orderId, buyerId: { $exists: false }, status: "paid", receiptHash: skillOrderHash(token), receiptExpiresAt: { $gt: new Date() },
  }, { projection: { _id: 1 } });
  if (!order) return false;
  const buyerHash = skillOrderHash(buyer);
  const claims = await skillOrderClaims();
  await claims.updateOne({ _id: `${buyerHash}:${orderId}` }, { $setOnInsert: { buyerHash, orderId } }, { upsert: true });
  return true;
}

export async function startSkillOrder(skillId: string, account: SkillAccount, guest: string | null) {
  const { id: buyerId, email } = account;
  const vertical = await getSkillCollection("/vertical-skills");
  const skill = await (await workSkillsCollection()).findOne({
    _id: workSkillId(skillId), hidden: { $ne: true }, bundled: { $ne: true }, purchasePending: { $ne: true },
    priceFen: { $gt: 0 }, categoryId: { $in: vertical?.categories.map(({ id }) => id) ?? [] },
  }, { projection: { title: 1, priceFen: 1 } });
  if (!skill?.priceFen) return null;

  const filter = await buyerOrderFilter({ account, guest });
  const orders = await skillOrdersCollection();
  const existing = await orders.findOne({
    ...filter, skillId, status: { $in: ["paid", "refund_pending"] },
  });
  if (existing) return existing;

  const base = `sk${skillOrderHash(`account:${buyerId}:${skillId}:${skill.priceFen}`).slice(0, 30)}`;
  // A new purchase after a refund must use a different gateway order number.
  let id = base;
  const prior = await orders.findOne({ _id: base }, { projection: { status: 1 } });
  if (prior?.status === "refunded") {
    const latest = await orders.findOne({ buyerId, skillId, priceFen: skill.priceFen }, { sort: { createdAt: -1 } });
    id = latest?.status === "pending" ? latest._id
      : `sk${skillOrderHash(`${base}:${latest?._id ?? base}`).slice(0, 30)}`;
  }
  const order: SkillOrder = {
    _id: id, buyerId, email, skillId, title: skill.title, priceFen: skill.priceFen,
    status: "pending", createdAt: new Date(),
  };
  try {
    return await orders.findOneAndUpdate({ _id: id }, { $setOnInsert: order }, { upsert: true, returnDocument: "after" });
  } catch (error) {
    if ((error as { code?: number })?.code !== 11000) throw error;
    return orders.findOne({ _id: id });
  }
}

export async function confirmSkillOrder(order: SkillOrder) {
  if (order.status !== "pending") return order;
  const tradeNo = await queryPaidSkillOrder(order._id, order.priceFen);
  if (!tradeNo) return order;
  const orders = await skillOrdersCollection();
  return await orders.findOneAndUpdate(
    { _id: order._id, status: "pending" },
    { $set: { status: "paid", tradeNo, paidAt: new Date() } },
    { returnDocument: "after" },
  ) ?? await orders.findOne({ _id: order._id }) ?? order;
}

export async function checkSkillOrderPayment(order: SkillOrder) {
  if (order.status !== "pending") return order;
  const now = new Date();
  const orders = await skillOrdersCollection();
  const checking = await orders.findOneAndUpdate({
    _id: order._id, status: "pending",
    $or: [{ lastCheckedAt: { $exists: false } }, { lastCheckedAt: { $lt: new Date(now.getTime() - 15_000) } }],
  }, { $set: { lastCheckedAt: now } }, { returnDocument: "after" });
  return checking ? confirmSkillOrder(checking) : await orders.findOne({ _id: order._id }) ?? order;
}

export async function refundSkillOrder(orderId: string) {
  if (!skillZpayConfig()) return "unavailable";
  const orders = await skillOrdersCollection();
  const order = await orders.findOneAndUpdate(
    { _id: orderId, status: "paid", tradeNo: { $exists: true } },
    { $set: { status: "refund_pending", refundStartedAt: new Date() } },
    { returnDocument: "after" },
  );
  if (!order) return "unavailable";

  // Keep uncertain refunds locked so a timeout cannot trigger a second refund.
  const accepted = await refundSkillZpayOrder(order);
  await orders.updateOne({ _id: orderId, status: "refund_pending" },
    accepted ? { $set: { status: "refunded", refundedAt: new Date() } }
      : { $set: { status: "paid" }, $unset: { refundStartedAt: "" } },
  );
  return accepted ? "refunded" : "rejected";
}
