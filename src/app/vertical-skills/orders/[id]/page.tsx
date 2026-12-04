import { notFound } from "next/navigation";
import { currentSkillBuyerContext, findBuyerSkillOrder, skillOrderId } from "@/lib/skill-orders";
import SkillBackLink from "@/components/SkillBackLink";
import SkillEmailLogin from "@/components/SkillEmailLogin";
import { skillEmailLoginEnabled } from "@/lib/skill-buyer-auth";
import { sendSkillReceipt, skillReceiptDelivery } from "@/lib/skill-receipts";
import { skillPriceAmount } from "@/lib/skill-price";
import { skillCheckoutUrl, skillZpayConfig } from "@/lib/skill-zpay";
import OrderPayment from "./OrderPayment";

export const dynamic = "force-dynamic";
export const metadata = { referrer: "no-referrer" as const, robots: { index: false, follow: false } };

export default async function SkillOrderPage({ params }: { params: { id: string } }) {
  if (!skillOrderId(params.id)) notFound();
  const buyer = await currentSkillBuyerContext();
  const order = await findBuyerSkillOrder(params.id, buyer);
  if (!order) return (
    <main className="h-dvh min-w-0 flex-1 overflow-y-auto bg-zinc-50 px-4 pb-24 pt-8 sm:pt-16">
      <section className="mx-auto max-w-lg space-y-5 rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-7">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-950">
          {buyer.account ? "当前邮箱无法访问此订单" : "验证购买邮箱以查看订单"}
        </h1>
        <SkillEmailLogin email={buyer.account?.email} enabled={skillEmailLoginEnabled()} />
        <SkillBackLink href="/vertical-skills/orders" label="返回我的订单" />
      </section>
    </main>
  );
  if (order.status === "paid" && !order.receiptSentAt) void sendSkillReceipt(order._id).catch(() => {});
  const payUrl = order.status === "pending" && skillZpayConfig() ? skillCheckoutUrl(order) : null;
  return (
    <main className="h-dvh min-w-0 flex-1 overflow-y-auto bg-zinc-50">
      <div className="mx-auto max-w-2xl space-y-5 px-4 pb-24 pt-8 sm:px-6 sm:pt-16">
        <SkillBackLink href="/vertical-skills/orders" label="返回我的订单" />
        <section className="overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4 p-5 sm:p-7">
            <div className="min-w-0 flex-1 basis-64">
              <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 [overflow-wrap:anywhere] sm:text-3xl">{order.title}</h1>
              <p className="mt-1 text-sm text-zinc-600">垂类 Skills · 永久</p>
            </div>
            <dl className="shrink-0">
              <dt className="text-sm text-zinc-600">订单金额</dt>
              <dd className="mt-0.5 text-3xl font-semibold leading-none tracking-tight text-zinc-950 tabular-nums">
                <span className="mr-0.5 text-lg">¥</span>{skillPriceAmount(order.priceFen)}
              </dd>
            </dl>
          </div>
          <div className="space-y-5 border-t border-dashed border-zinc-300 p-5 sm:p-7">
            <OrderPayment orderId={order._id} skillId={order.skillId} title={order.title}
              initialStatus={order.status} initialReceipt={skillReceiptDelivery(order)} payUrl={payUrl} />
            <dl className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-t border-zinc-100 pt-4 text-sm text-zinc-600">
              <dt>订单号</dt>
              <dd className="break-all font-mono text-xs text-zinc-700">{order._id}</dd>
            </dl>
          </div>
        </section>
      </div>
    </main>
  );
}
